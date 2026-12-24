-- Marketplace privilege hardening: applicant status, package limits, favorites and notifications.
create or replace function public.marketplace_guard_application()
returns trigger language plpgsql set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if tg_op='UPDATE' then
      raise exception 'Only marketplace administrators can update an application after submission';
    end if;
    if new.status<>'pending' or new.reviewed_by is not null or new.reviewed_at is not null or new.admin_note is not null then
      raise exception 'New applications must be submitted as pending and cannot include administrator review fields';
    end if;
  end if;
  return new;
end $$;
drop trigger if exists marketplace_application_guard on public.marketplace_applications;
create trigger marketplace_application_guard before insert or update on public.marketplace_applications
for each row execute function public.marketplace_guard_application();

create or replace function public.marketplace_validate_package_price()
returns trigger language plpgsql set search_path=public as $$
declare v_settings public.marketplace_settings%rowtype;
begin
  select * into v_settings from public.marketplace_settings where id=1;
  if new.price<v_settings.minimum_price or new.price>v_settings.maximum_price then
    raise exception 'Package price must be between % and %',v_settings.minimum_price,v_settings.maximum_price;
  end if;
  if not (new.currency=any(v_settings.supported_currencies)) then
    raise exception 'This currency is not enabled in marketplace settings';
  end if;
  return new;
end $$;
drop trigger if exists marketplace_package_price_guard on public.marketplace_lesson_packages;
create trigger marketplace_package_price_guard before insert or update of price,currency on public.marketplace_lesson_packages
for each row execute function public.marketplace_validate_package_price();

drop policy if exists marketplace_favorites_owner on public.marketplace_favorites;
create policy marketplace_favorites_owner on public.marketplace_favorites for all to authenticated
using (
  public.is_admin() or (
    student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='student')
  )
)
with check (
  public.is_admin() or (
    student_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='student')
  )
);


-- Remove Supabase default table grants and rebuild a least-privilege grant matrix.
revoke all on public.marketplace_settings,public.marketplace_teacher_profiles,public.marketplace_teacher_subjects,
  public.marketplace_teacher_qualifications,public.marketplace_teacher_experience,public.marketplace_lesson_packages,
  public.marketplace_availability,public.marketplace_blocked_dates,public.marketplace_applications,
  public.marketplace_bookings,public.marketplace_reviews,public.marketplace_favorites,
  public.marketplace_payments,public.marketplace_commissions,public.marketplace_payouts,
  public.marketplace_reports,public.marketplace_notifications from anon,authenticated;

grant select on public.marketplace_settings,public.marketplace_teacher_profiles,public.marketplace_teacher_subjects,
  public.marketplace_teacher_qualifications,public.marketplace_teacher_experience,public.marketplace_lesson_packages,
  public.marketplace_availability,public.marketplace_reviews to anon,authenticated;
grant insert,update,delete on public.marketplace_teacher_profiles,public.marketplace_teacher_subjects,
  public.marketplace_teacher_qualifications,public.marketplace_teacher_experience,public.marketplace_lesson_packages,
  public.marketplace_availability,public.marketplace_blocked_dates,public.marketplace_favorites to authenticated;
grant insert,update on public.marketplace_applications to authenticated;
grant select on public.marketplace_applications,public.marketplace_blocked_dates,public.marketplace_bookings,
  public.marketplace_payments,public.marketplace_commissions,public.marketplace_payouts,
  public.marketplace_reports,public.marketplace_notifications to authenticated;
grant insert,update on public.marketplace_reports to authenticated;
grant insert on public.marketplace_reviews to authenticated;
grant update(teacher_response) on public.marketplace_reviews to authenticated;
grant update on public.marketplace_settings to authenticated;
grant update(read_at) on public.marketplace_notifications to authenticated;

-- Sensitive financial tables are read-only to clients; writes must originate from a verified server integration.
revoke insert,update,delete on public.marketplace_bookings,public.marketplace_payments,
  public.marketplace_commissions,public.marketplace_payouts from anon,authenticated;


-- Public directory access must not expose internal account IDs or private document paths.
revoke select on public.marketplace_teacher_profiles,public.marketplace_teacher_qualifications,public.marketplace_reviews from anon,authenticated;
grant select(id,slug,full_name,avatar_url,country,city,headline,biography,introduction,teaching_philosophy,
  languages,years_experience,timezone,online_lessons,in_person_lessons,accepting_new_students,status,
  is_published,is_verified,is_featured,completed_lessons_count,created_at,updated_at)
  on public.marketplace_teacher_profiles to anon;
grant select(id,user_id,slug,full_name,avatar_url,country,city,headline,biography,introduction,teaching_philosophy,
  languages,years_experience,timezone,online_lessons,in_person_lessons,accepting_new_students,status,
  is_published,is_verified,is_featured,approved_by,approved_at,completed_lessons_count,created_at,updated_at)
  on public.marketplace_teacher_profiles to authenticated;
grant select(id,teacher_profile_id,institution,degree,specialization,is_public,created_at)
  on public.marketplace_teacher_qualifications to anon,authenticated;
grant select(id,teacher_profile_id,institution,degree,specialization,is_public,created_at,certificate_path)
  on public.marketplace_teacher_qualifications to authenticated;
grant select(id,teacher_profile_id,overall_rating,teaching_quality,communication,punctuality,
  feedback,teacher_response,moderation_status,created_at,updated_at)
  on public.marketplace_reviews to anon;
grant select(id,booking_id,teacher_profile_id,student_id,overall_rating,teaching_quality,communication,
  punctuality,feedback,teacher_response,moderation_status,created_at,updated_at)
  on public.marketplace_reviews to authenticated;
