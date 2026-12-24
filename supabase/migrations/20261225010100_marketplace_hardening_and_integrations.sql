-- Marketplace hardening and integration with Timson's existing private messaging and Live Classroom.
create or replace function public.marketplace_set_booking_status(
  p_booking_id uuid,
  p_status text,
  p_note text default null
) returns uuid
language plpgsql security definer
set search_path=public
as $$
declare
  v_booking public.marketplace_bookings%rowtype;
  v_teacher_user uuid;
  v_settings public.marketplace_settings%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  if p_status not in ('confirmed','rejected','cancelled','completed','no_show') then raise exception 'Invalid booking status'; end if;
  select b into v_booking
  from public.marketplace_bookings b
  where b.id=p_booking_id for update;
  if not found then raise exception 'Booking not found'; end if;
  select t.user_id into v_teacher_user
  from public.marketplace_teacher_profiles t where t.id=v_booking.teacher_profile_id;
  if not public.is_admin() and auth.uid()<>v_teacher_user and auth.uid()<>v_booking.student_id then
    raise exception 'You are not authorized to manage this booking';
  end if;
  if p_status in ('confirmed','rejected') and auth.uid()<>v_teacher_user and not public.is_admin() then
    raise exception 'Only the teacher or an administrator can respond to a request';
  end if;
  if p_status in ('completed','no_show') and auth.uid()<>v_teacher_user and not public.is_admin() then
    raise exception 'Only the teacher or an administrator can complete a lesson or record a no-show';
  end if;
  if p_status='cancelled' and auth.uid()=v_booking.student_id and not public.is_admin() then
    select * into v_settings from public.marketplace_settings where id=1;
    if v_booking.status='confirmed' and v_booking.starts_at < now()+make_interval(hours=>v_settings.cancellation_notice_hours) then
      raise exception 'The student cancellation window has passed. Contact the teacher or administrator.';
    end if;
  end if;
  if v_booking.status not in ('pending','confirmed') then raise exception 'This booking can no longer be changed'; end if;
  if p_status in ('confirmed','rejected') and v_booking.status<>'pending' then
    raise exception 'Only pending requests can be accepted or rejected';
  end if;
  if p_status in ('completed','no_show') and v_booking.status<>'confirmed' then
    raise exception 'Only confirmed lessons can be completed or marked no-show';
  end if;
  if p_status='confirmed' and v_booking.starts_at<=now() then
    raise exception 'A lesson that has already started cannot be confirmed';
  end if;
  update public.marketplace_bookings
    set status=p_status,status_note=left(coalesce(p_note,''),1000),updated_at=now()
    where id=p_booking_id;
  return p_booking_id;
end $$;

create or replace function public.marketplace_publish_teacher_profile(p_publish boolean)
returns uuid
language plpgsql security definer set search_path=public as $$
declare v_profile public.marketplace_teacher_profiles%rowtype;
begin
  if auth.uid() is null then raise exception 'Authentication required'; end if;
  select * into v_profile from public.marketplace_teacher_profiles where user_id=auth.uid() for update;
  if not found then raise exception 'Create or obtain approval for a marketplace profile first'; end if;
  if v_profile.status<>'approved' then raise exception 'Your marketplace profile must be approved before publication'; end if;
  if p_publish and (
    not exists(select 1 from public.marketplace_teacher_subjects s where s.teacher_profile_id=v_profile.id)
    or not exists(select 1 from public.marketplace_lesson_packages p where p.teacher_profile_id=v_profile.id and p.is_active)
    or char_length(btrim(v_profile.headline))<5
    or char_length(btrim(v_profile.biography))<40
  ) then raise exception 'Add a subject, an active lesson package, a professional headline and a biography before publishing'; end if;
  perform set_config('app.marketplace_publish','on',true);
  update public.marketplace_teacher_profiles set is_published=p_publish,updated_at=now() where id=v_profile.id;
  return v_profile.id;
end $$;

create or replace function public.marketplace_start_conversation(
  p_teacher_profile_id uuid,
  p_message text
) returns uuid
language plpgsql security definer set search_path=public as $$
declare
  v_student uuid:=auth.uid();
  v_teacher uuid;
  v_name text;
  v_conversation uuid;
begin
  if v_student is null then raise exception 'Authentication required'; end if;
  if char_length(btrim(coalesce(p_message,''))) not between 1 and 4000 then raise exception 'Write a message between 1 and 4000 characters'; end if;
  if not exists(select 1 from public.profiles where id=v_student and role='student') then
    raise exception 'Only student accounts can start a marketplace teacher enquiry';
  end if;
  select t.user_id,t.full_name into v_teacher,v_name
  from public.marketplace_teacher_profiles t
  where t.id=p_teacher_profile_id and t.status='approved' and t.is_published;
  if not found then raise exception 'This teacher profile is not available'; end if;
  insert into public.message_conversations(user_id,recipient_id,subject)
  values(v_student,v_teacher,'Marketplace enquiry · '||left(v_name,100))
  returning id into v_conversation;
  insert into public.message_replies(conversation_id,sender_id,body)
  values(v_conversation,v_student,left(btrim(p_message),4000));
  return v_conversation;
end $$;

create or replace function public.marketplace_guard_review_update()
returns trigger language plpgsql set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if not exists(select 1 from public.marketplace_teacher_profiles t where t.id=old.teacher_profile_id and t.user_id=auth.uid()) then
      raise exception 'Only the teacher or an administrator can respond to this review';
    end if;
    if new.booking_id is distinct from old.booking_id
      or new.teacher_profile_id is distinct from old.teacher_profile_id
      or new.student_id is distinct from old.student_id
      or new.overall_rating is distinct from old.overall_rating
      or new.teaching_quality is distinct from old.teaching_quality
      or new.communication is distinct from old.communication
      or new.punctuality is distinct from old.punctuality
      or new.feedback is distinct from old.feedback
      or new.moderation_status is distinct from old.moderation_status then
      raise exception 'Teachers may only add or edit their public response';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists marketplace_review_update_guard on public.marketplace_reviews;
create trigger marketplace_review_update_guard before update on public.marketplace_reviews
for each row execute function public.marketplace_guard_review_update();

create or replace function public.marketplace_record_paid_commission()
returns trigger language plpgsql security definer set search_path=public as $$
declare v_booking public.marketplace_bookings%rowtype;
begin
  if new.status='paid' then
    if tg_op='INSERT' or old.status is distinct from 'paid' then
      select * into v_booking from public.marketplace_bookings where id=new.booking_id;
      if not found then raise exception 'Payment booking not found'; end if;
      insert into public.marketplace_commissions(
        booking_id,teacher_profile_id,gross_amount,commission_rate,commission_amount,teacher_amount,currency,status
      ) values(
        v_booking.id,v_booking.teacher_profile_id,v_booking.price,v_booking.commission_rate,
        v_booking.platform_commission,v_booking.teacher_earnings,v_booking.currency,'earned'
      ) on conflict(booking_id) do update set status='earned';
    end if;
  elsif new.status in ('refunded','partially_refunded','disputed') then
    update public.marketplace_commissions set status='reversed'
    where booking_id=new.booking_id;
  end if;
  return new;
end $$;

drop trigger if exists marketplace_payment_commission on public.marketplace_payments;
create trigger marketplace_payment_commission after insert or update on public.marketplace_payments
for each row execute function public.marketplace_record_paid_commission();

revoke all on function public.marketplace_set_booking_status(uuid,text,text) from public,anon;
grant execute on function public.marketplace_set_booking_status(uuid,text,text) to authenticated;
revoke all on function public.marketplace_publish_teacher_profile(boolean) from public,anon;
grant execute on function public.marketplace_publish_teacher_profile(boolean) to authenticated;
revoke all on function public.marketplace_start_conversation(uuid,text) from public,anon;
grant execute on function public.marketplace_start_conversation(uuid,text) to authenticated;

-- Do not allow clients to write payment, commission or payout ledger rows.
revoke insert,update,delete on public.marketplace_payments from anon,authenticated;
revoke insert,update,delete on public.marketplace_commissions from anon,authenticated;
revoke insert,update,delete on public.marketplace_payouts from anon,authenticated;
