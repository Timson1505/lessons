-- Marketplace quality-of-life and administrative controls.
alter table public.marketplace_applications add column if not exists applicant_phone text;
alter table public.marketplace_teacher_profiles add column if not exists completed_lessons_count integer not null default 0 check (completed_lessons_count >= 0);
alter table public.marketplace_bookings add column if not exists student_display_name text;
alter table public.marketplace_bookings add column if not exists teacher_display_name text;

create or replace function public.marketplace_snapshot_booking_names()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  select coalesce(nullif(btrim(p.name),''),'Student') into new.student_display_name
  from public.profiles p where p.id=new.student_id;
  select t.full_name into new.teacher_display_name
  from public.marketplace_teacher_profiles t where t.id=new.teacher_profile_id;
  return new;
end $$;
drop trigger if exists marketplace_booking_name_snapshot on public.marketplace_bookings;
create trigger marketplace_booking_name_snapshot before insert on public.marketplace_bookings
for each row execute function public.marketplace_snapshot_booking_names();

create or replace function public.marketplace_increment_completed_lessons()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if new.status='completed' and old.status is distinct from 'completed' then
    update public.marketplace_teacher_profiles
      set completed_lessons_count=completed_lessons_count+1,updated_at=now()
      where id=new.teacher_profile_id;
  end if;
  return new;
end $$;
drop trigger if exists marketplace_completed_lessons_count on public.marketplace_bookings;
create trigger marketplace_completed_lessons_count after update of status on public.marketplace_bookings
for each row execute function public.marketplace_increment_completed_lessons();

create or replace function public.marketplace_admin_moderate_review(p_review_id uuid,p_status text)
returns uuid language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('published','hidden','under_review') then raise exception 'Invalid moderation status'; end if;
  update public.marketplace_reviews set moderation_status=p_status,updated_at=now() where id=p_review_id;
  if not found then raise exception 'Review not found'; end if;
  return p_review_id;
end $$;

create or replace function public.marketplace_admin_review_report(p_report_id uuid,p_status text,p_note text default null)
returns uuid language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('investigating','resolved','dismissed') then raise exception 'Invalid report status'; end if;
  update public.marketplace_reports set status=p_status,admin_note=left(coalesce(p_note,''),2000),
    reviewed_by=auth.uid(),reviewed_at=now() where id=p_report_id;
  if not found then raise exception 'Report not found'; end if;
  return p_report_id;
end $$;

revoke all on function public.marketplace_admin_moderate_review(uuid,text) from public,anon;
grant execute on function public.marketplace_admin_moderate_review(uuid,text) to authenticated;
revoke all on function public.marketplace_admin_review_report(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_report(uuid,text,text) to authenticated;

-- Live Classroom subject labels remain data-driven for future marketplace subjects.
alter table public.live_classes drop constraint if exists live_classes_subject_check;
alter table public.live_classes add constraint live_classes_subject_check
  check (char_length(btrim(subject)) between 2 and 80);
