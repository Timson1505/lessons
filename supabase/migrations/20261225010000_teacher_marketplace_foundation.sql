-- Timson's Marketplace: secure tutor marketplace foundation.
-- Extends the existing profiles, role, messaging and Live Classroom systems.
create extension if not exists pgcrypto;

create table if not exists public.marketplace_settings (
  id smallint primary key default 1 check (id = 1),
  enabled boolean not null default true,
  commission_rate numeric(5,4) not null default 0.1500 check (commission_rate >= 0 and commission_rate <= 0.5000),
  minimum_price numeric(12,2) not null default 1 check (minimum_price > 0),
  maximum_price numeric(12,2) not null default 10000 check (maximum_price >= minimum_price),
  supported_currencies text[] not null default array['USD','EUR','KGS','GBP']::text[],
  cancellation_notice_hours integer not null default 24 check (cancellation_notice_hours between 0 and 720),
  minimum_booking_notice_minutes integer not null default 120 check (minimum_booking_notice_minutes between 0 and 10080),
  maximum_advance_days integer not null default 90 check (maximum_advance_days between 1 and 365),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);
insert into public.marketplace_settings(id) values (1) on conflict (id) do nothing;

create table if not exists public.marketplace_teacher_profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references public.profiles(id) on delete cascade,
  slug text not null unique check (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  avatar_url text,
  country text,
  city text,
  headline text not null default '' check (char_length(headline) <= 180),
  biography text not null default '' check (char_length(biography) <= 6000),
  introduction text not null default '' check (char_length(introduction) <= 3000),
  teaching_philosophy text not null default '' check (char_length(teaching_philosophy) <= 3000),
  languages text[] not null default '{}'::text[],
  years_experience smallint not null default 0 check (years_experience between 0 and 60),
  timezone text not null default 'UTC',
  online_lessons boolean not null default true,
  in_person_lessons boolean not null default false,
  accepting_new_students boolean not null default true,
  status text not null default 'draft' check (status in ('draft','pending','approved','rejected','suspended')),
  is_published boolean not null default false,
  is_verified boolean not null default false,
  is_featured boolean not null default false,
  approved_by uuid references public.profiles(id) on delete set null,
  approved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_teacher_subjects (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  subject_name text not null check (char_length(btrim(subject_name)) between 2 and 80),
  is_primary boolean not null default false,
  teaching_levels text[] not null default '{}'::text[],
  created_at timestamptz not null default now(),
  unique (teacher_profile_id, subject_name)
);

create table if not exists public.marketplace_teacher_qualifications (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  institution text not null check (char_length(btrim(institution)) between 2 and 180),
  degree text not null check (char_length(btrim(degree)) between 2 and 180),
  specialization text,
  certificate_path text,
  is_public boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.marketplace_teacher_experience (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  employer text not null check (char_length(btrim(employer)) between 2 and 180),
  position text not null check (char_length(btrim(position)) between 2 and 180),
  description text not null default '' check (char_length(description) <= 3000),
  started_on date,
  ended_on date,
  is_current boolean not null default false,
  is_public boolean not null default true,
  created_at timestamptz not null default now(),
  check (ended_on is null or started_on is null or ended_on >= started_on)
);

create table if not exists public.marketplace_lesson_packages (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  subject_name text not null check (char_length(btrim(subject_name)) between 2 and 80),
  teaching_level text not null default 'All levels' check (char_length(teaching_level) between 2 and 80),
  title text not null check (char_length(btrim(title)) between 2 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  duration_minutes smallint not null check (duration_minutes in (30,45,60,90)),
  price numeric(12,2) not null check (price > 0),
  currency text not null check (currency in ('USD','EUR','KGS','GBP')),
  lesson_format text not null default 'online' check (lesson_format in ('online','in_person','either')),
  lesson_type text not null default 'individual' check (lesson_type in ('individual','group')),
  max_students smallint not null default 1 check (max_students between 1 and 30),
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_availability (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  day_of_week smallint not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null,
  timezone text not null default 'UTC',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  check (end_time > start_time)
);

create table if not exists public.marketplace_blocked_dates (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  blocked_date date not null,
  all_day boolean not null default true,
  start_time time,
  end_time time,
  reason text,
  created_at timestamptz not null default now(),
  check (all_day or (start_time is not null and end_time is not null and end_time > start_time)),
  unique (teacher_profile_id, blocked_date, start_time, end_time)
);

create table if not exists public.marketplace_applications (
  id uuid primary key default gen_random_uuid(),
  applicant_id uuid not null references public.profiles(id) on delete cascade,
  full_name text not null check (char_length(btrim(full_name)) between 2 and 120),
  country text,
  city text,
  subjects text[] not null default '{}'::text[],
  years_experience smallint not null default 0 check (years_experience between 0 and 60),
  education text,
  qualifications text,
  languages text[] not null default '{}'::text[],
  biography text not null default '' check (char_length(biography) <= 6000),
  methodology text not null default '' check (char_length(methodology) <= 3000),
  expected_prices jsonb not null default '[]'::jsonb,
  lesson_formats text[] not null default array['online']::text[],
  certificate_paths text[] not null default '{}'::text[],
  status text not null default 'pending' check (status in ('pending','under_review','approved','rejected','suspended')),
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index if not exists marketplace_one_open_application_per_user
  on public.marketplace_applications(applicant_id)
  where status in ('pending','under_review');

create table if not exists public.marketplace_bookings (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles(id) on delete restrict,
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete restrict,
  package_id uuid not null references public.marketplace_lesson_packages(id) on delete restrict,
  subject_name text not null,
  teaching_level text not null,
  lesson_format text not null check (lesson_format in ('online','in_person')),
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  timezone text not null default 'UTC',
  duration_minutes smallint not null check (duration_minutes in (30,45,60,90)),
  price numeric(12,2) not null check (price > 0),
  currency text not null check (currency in ('USD','EUR','KGS','GBP')),
  commission_rate numeric(5,4) not null check (commission_rate between 0 and 0.5000),
  platform_commission numeric(12,2) not null check (platform_commission >= 0),
  teacher_earnings numeric(12,2) not null check (teacher_earnings >= 0),
  status text not null default 'pending' check (status in ('pending','confirmed','rejected','cancelled','completed','no_show')),
  student_note text not null default '' check (char_length(student_note) <= 2000),
  status_note text,
  live_class_id uuid references public.live_classes(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (ends_at > starts_at),
  check (platform_commission + teacher_earnings = price)
);

create table if not exists public.marketplace_reviews (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.marketplace_bookings(id) on delete cascade,
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  overall_rating smallint not null check (overall_rating between 1 and 5),
  teaching_quality smallint not null check (teaching_quality between 1 and 5),
  communication smallint not null check (communication between 1 and 5),
  punctuality smallint not null check (punctuality between 1 and 5),
  feedback text not null default '' check (char_length(feedback) <= 3000),
  teacher_response text check (teacher_response is null or char_length(teacher_response) <= 2000),
  moderation_status text not null default 'published' check (moderation_status in ('published','hidden','under_review')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_favorites (
  student_id uuid not null references public.profiles(id) on delete cascade,
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (student_id, teacher_profile_id)
);

create table if not exists public.marketplace_payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.marketplace_bookings(id) on delete restrict,
  payer_id uuid not null references public.profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','EUR','KGS','GBP')),
  status text not null default 'unpaid' check (status in ('unpaid','pending','paid','refunded','partially_refunded','failed','disputed')),
  provider text,
  provider_payment_id text unique,
  provider_reference text,
  paid_at timestamptz,
  refunded_amount numeric(12,2) not null default 0 check (refunded_amount >= 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_commissions (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null unique references public.marketplace_bookings(id) on delete restrict,
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete restrict,
  gross_amount numeric(12,2) not null check (gross_amount > 0),
  commission_rate numeric(5,4) not null check (commission_rate between 0 and 0.5000),
  commission_amount numeric(12,2) not null check (commission_amount >= 0),
  teacher_amount numeric(12,2) not null check (teacher_amount >= 0),
  currency text not null check (currency in ('USD','EUR','KGS','GBP')),
  status text not null default 'pending' check (status in ('pending','earned','reversed')),
  created_at timestamptz not null default now(),
  check (commission_amount + teacher_amount = gross_amount)
);

create table if not exists public.marketplace_payouts (
  id uuid primary key default gen_random_uuid(),
  teacher_profile_id uuid not null references public.marketplace_teacher_profiles(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null check (currency in ('USD','EUR','KGS','GBP')),
  status text not null default 'pending' check (status in ('pending','processing','paid','failed','cancelled')),
  provider text,
  provider_payout_id text unique,
  paid_at timestamptz,
  admin_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.marketplace_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references public.profiles(id) on delete cascade,
  teacher_profile_id uuid references public.marketplace_teacher_profiles(id) on delete cascade,
  review_id uuid references public.marketplace_reviews(id) on delete cascade,
  reason text not null check (char_length(btrim(reason)) between 5 and 2000),
  status text not null default 'open' check (status in ('open','investigating','resolved','dismissed')),
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  check (num_nonnulls(teacher_profile_id,review_id) = 1)
);

create table if not exists public.marketplace_notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  event_key text not null unique,
  event_type text not null,
  title text not null,
  message text not null,
  entity_type text,
  entity_id uuid,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists marketplace_teacher_public_idx on public.marketplace_teacher_profiles(status,is_published,is_featured,created_at desc);
create index if not exists marketplace_teacher_location_idx on public.marketplace_teacher_profiles(country,city);
create index if not exists marketplace_subject_search_idx on public.marketplace_teacher_subjects(subject_name,teacher_profile_id);
create index if not exists marketplace_package_search_idx on public.marketplace_lesson_packages(currency,price,teacher_profile_id) where is_active;
create index if not exists marketplace_availability_lookup_idx on public.marketplace_availability(teacher_profile_id,day_of_week,start_time) where is_active;
create index if not exists marketplace_bookings_teacher_time_idx on public.marketplace_bookings(teacher_profile_id,starts_at,ends_at) where status in ('pending','confirmed');
create index if not exists marketplace_bookings_student_idx on public.marketplace_bookings(student_id,starts_at desc);
create index if not exists marketplace_reviews_teacher_idx on public.marketplace_reviews(teacher_profile_id,created_at desc) where moderation_status='published';
create index if not exists marketplace_notifications_user_idx on public.marketplace_notifications(user_id,created_at desc);

create or replace function public.marketplace_touch_updated_at()
returns trigger language plpgsql set search_path=public as $$
begin new.updated_at := now(); return new; end $$;

create or replace function public.marketplace_guard_teacher_profile()
returns trigger language plpgsql set search_path=public as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if new.status is distinct from old.status
      or (new.is_published is distinct from old.is_published and current_setting('app.marketplace_publish',true) is distinct from 'on')
      or new.is_verified is distinct from old.is_verified
      or new.is_featured is distinct from old.is_featured
      or new.approved_by is distinct from old.approved_by
      or new.approved_at is distinct from old.approved_at then
      raise exception 'Only marketplace administrators can change approval, publication, verification or featured status';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists marketplace_teacher_profile_guard on public.marketplace_teacher_profiles;
create trigger marketplace_teacher_profile_guard before update on public.marketplace_teacher_profiles
for each row execute function public.marketplace_guard_teacher_profile();

do $$
declare t text;
begin
  foreach t in array array[
    'marketplace_teacher_profiles','marketplace_lesson_packages','marketplace_applications',
    'marketplace_bookings','marketplace_reviews','marketplace_payments','marketplace_payouts',
    'marketplace_settings'
  ] loop
    execute format('drop trigger if exists %I_touch on public.%I',t,t);
    execute format('create trigger %I_touch before update on public.%I for each row execute function public.marketplace_touch_updated_at()',t,t);
  end loop;
end $$;

create or replace function public.marketplace_search_rating(p_teacher_profile_id uuid)
returns table(average_rating numeric, review_count bigint)
language sql stable security invoker set search_path=public as $$
  select round(avg(r.overall_rating)::numeric,2), count(*)
  from public.marketplace_reviews r
  where r.teacher_profile_id=p_teacher_profile_id and r.moderation_status='published'
$$;

create or replace function public.marketplace_create_booking(
  p_teacher_profile_id uuid,
  p_package_id uuid,
  p_starts_at timestamptz,
  p_lesson_format text,
  p_student_note text default ''
) returns uuid
language plpgsql security definer
set search_path=public
as $$
declare
  v_student uuid := auth.uid();
  v_teacher public.marketplace_teacher_profiles%rowtype;
  v_package public.marketplace_lesson_packages%rowtype;
  v_settings public.marketplace_settings%rowtype;
  v_ends_at timestamptz;
  v_local_start timestamp;
  v_local_end timestamp;
  v_booking_id uuid;
begin
  if v_student is null then raise exception 'Authentication required'; end if;
  if not exists(select 1 from public.profiles p where p.id=v_student and p.role='student') then
    raise exception 'Only student accounts can request marketplace lessons';
  end if;
  select * into v_teacher from public.marketplace_teacher_profiles
    where id=p_teacher_profile_id and status='approved' and is_published and accepting_new_students
    for update;
  if not found then raise exception 'This teacher is not currently accepting bookings'; end if;
  if v_teacher.user_id=v_student then raise exception 'You cannot book yourself'; end if;
  select * into v_package from public.marketplace_lesson_packages
    where id=p_package_id and teacher_profile_id=p_teacher_profile_id and is_active;
  if not found then raise exception 'The selected lesson package is unavailable'; end if;
  if v_package.lesson_type<>'individual' then raise exception 'Group lesson bookings are not enabled yet'; end if;
  if v_package.lesson_format not in (p_lesson_format,'either') then raise exception 'The selected package does not support this lesson format'; end if;
  if p_lesson_format not in ('online','in_person') then raise exception 'Invalid lesson format'; end if;
  if p_lesson_format='online' and not v_teacher.online_lessons then raise exception 'This teacher does not offer online lessons'; end if;
  if p_lesson_format='in_person' and not v_teacher.in_person_lessons then raise exception 'This teacher does not offer in-person lessons'; end if;
  select * into v_settings from public.marketplace_settings where id=1;
  if not found or not v_settings.enabled then raise exception 'Marketplace bookings are temporarily disabled'; end if;
  if v_package.price < v_settings.minimum_price or v_package.price > v_settings.maximum_price then
    raise exception 'The package price is outside current marketplace limits';
  end if;
  if not (v_package.currency=any(v_settings.supported_currencies)) then raise exception 'This currency is not currently supported'; end if;
  if p_starts_at < now() + make_interval(mins=>v_settings.minimum_booking_notice_minutes) then
    raise exception 'This time does not meet the minimum booking notice';
  end if;
  if p_starts_at > now() + make_interval(days=>v_settings.maximum_advance_days) then
    raise exception 'This date is outside the advance booking window';
  end if;
  v_ends_at := p_starts_at + make_interval(mins=>v_package.duration_minutes);
  v_local_start := p_starts_at at time zone v_teacher.timezone;
  v_local_end := v_ends_at at time zone v_teacher.timezone;
  if not exists (
    select 1 from public.marketplace_availability a
    where a.teacher_profile_id=p_teacher_profile_id and a.is_active
      and a.day_of_week=extract(dow from v_local_start)::int
      and a.start_time <= v_local_start::time and a.end_time >= v_local_end::time
  ) then raise exception 'The selected time is not within the teacher availability'; end if;
  if exists (
    select 1 from public.marketplace_blocked_dates b
    where b.teacher_profile_id=p_teacher_profile_id and b.blocked_date=v_local_start::date
      and (b.all_day or (b.start_time < v_local_end::time and b.end_time > v_local_start::time))
  ) then raise exception 'The teacher is unavailable at this time'; end if;
  if exists (
    select 1 from public.marketplace_bookings b
    where b.teacher_profile_id=p_teacher_profile_id
      and b.status in ('pending','confirmed')
      and tstzrange(b.starts_at,b.ends_at,'[)') && tstzrange(p_starts_at,v_ends_at,'[)')
  ) then raise exception 'This time has already been requested or booked'; end if;
  insert into public.marketplace_bookings(
    student_id,teacher_profile_id,package_id,subject_name,teaching_level,lesson_format,
    starts_at,ends_at,timezone,duration_minutes,price,currency,commission_rate,
    platform_commission,teacher_earnings,student_note
  ) values (
    v_student,p_teacher_profile_id,p_package_id,v_package.subject_name,v_package.teaching_level,p_lesson_format,
    p_starts_at,v_ends_at,v_teacher.timezone,v_package.duration_minutes,v_package.price,v_package.currency,
    v_settings.commission_rate,round(v_package.price*v_settings.commission_rate,2),
    v_package.price-round(v_package.price*v_settings.commission_rate,2),coalesce(left(p_student_note,2000),'')
  ) returning id into v_booking_id;
  return v_booking_id;
end $$;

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
  if v_booking.status='pending' and p_status in ('completed','no_show') then raise exception 'A pending booking cannot be completed'; end if;
  update public.marketplace_bookings
    set status=p_status,status_note=left(coalesce(p_note,''),1000),updated_at=now()
    where id=p_booking_id;
  return p_booking_id;
end $$;

create or replace function public.marketplace_review_completed_booking()
returns trigger language plpgsql security definer set search_path=public as $$
begin
  if not exists (
    select 1 from public.marketplace_bookings b
    where b.id=new.booking_id and b.student_id=new.student_id
      and b.teacher_profile_id=new.teacher_profile_id and b.status='completed'
  ) then raise exception 'Only the student from a completed booking can review this teacher'; end if;
  if exists(select 1 from public.marketplace_teacher_profiles t where t.id=new.teacher_profile_id and t.user_id=new.student_id) then
    raise exception 'Teachers cannot review themselves';
  end if;
  return new;
end $$;
drop trigger if exists marketplace_review_eligibility on public.marketplace_reviews;
create trigger marketplace_review_eligibility before insert on public.marketplace_reviews
for each row execute function public.marketplace_review_completed_booking();

create or replace function public.marketplace_booking_events()
returns trigger language plpgsql security definer set search_path=public as $$
declare
  v_teacher_user uuid;
  v_live_id uuid;
begin
  select user_id into v_teacher_user from public.marketplace_teacher_profiles where id=new.teacher_profile_id;
  if tg_op='INSERT' then
    insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
    values(v_teacher_user,'booking:'||new.id::text||':pending:teacher','booking_request','New lesson request',
      'A student has requested a lesson. Review the booking in My Teaching Profile.','booking',new.id)
    on conflict(event_key) do nothing;
    insert into public.marketplace_payments(booking_id,payer_id,amount,currency,status)
    values(new.id,new.student_id,new.price,new.currency,'unpaid')
    on conflict(booking_id) do nothing;
  elsif new.status is distinct from old.status then
    if new.status='confirmed' and new.lesson_format='online' and new.live_class_id is null then
      insert into public.live_classes(
        teacher_id,title,description,subject,level,class_type,scheduled_start,scheduled_end,
        timezone,status,created_by,max_participants
      ) values (
        v_teacher_user,'Marketplace lesson · '||new.subject_name,
        'Booked lesson in Timson''s Marketplace.',''||new.subject_name,new.teaching_level,
        'individual',new.starts_at,new.ends_at,new.timezone,'scheduled',v_teacher_user,2
      ) returning id into v_live_id;
      insert into public.live_class_participants(class_id,user_id,invitation_status,invited_by)
      values(v_live_id,new.student_id,'accepted',v_teacher_user)
      on conflict(class_id,user_id) do nothing;
      update public.marketplace_bookings set live_class_id=v_live_id where id=new.id;
    end if;
    if new.status='confirmed' then
      insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
      values(new.student_id,'booking:'||new.id::text||':confirmed:student','booking_confirmed','Lesson confirmed',
        'Your teacher confirmed the lesson. Open My Bookings to view the classroom details.','booking',new.id)
      on conflict(event_key) do nothing;
    elsif new.status='rejected' then
      insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
      values(new.student_id,'booking:'||new.id::text||':rejected:student','booking_rejected','Booking request declined',
        'Your teacher could not accept this lesson request.','booking',new.id)
      on conflict(event_key) do nothing;
    elsif new.status='cancelled' then
      insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
      values(new.student_id,'booking:'||new.id::text||':cancelled:student','booking_cancelled','Lesson cancelled',
        'A marketplace lesson booking has been cancelled.','booking',new.id)
      on conflict(event_key) do nothing;
      if new.live_class_id is not null then
        update public.live_classes set status='cancelled',updated_at=now() where id=new.live_class_id;
      end if;
    end if;
  end if;
  return new;
end $$;
drop trigger if exists marketplace_booking_events_after_insert on public.marketplace_bookings;
create trigger marketplace_booking_events_after_insert after insert on public.marketplace_bookings
for each row execute function public.marketplace_booking_events();
drop trigger if exists marketplace_booking_events_after_update on public.marketplace_bookings;
create trigger marketplace_booking_events_after_update after update of status on public.marketplace_bookings
for each row execute function public.marketplace_booking_events();

create or replace function public.marketplace_review_rating_summary(p_teacher_profile_id uuid)
returns table(average_rating numeric, review_count bigint)
language sql stable security invoker set search_path=public as $$
  select coalesce(round(avg(overall_rating)::numeric,2),0),count(*)
  from public.marketplace_reviews
  where teacher_profile_id=p_teacher_profile_id and moderation_status='published'
$$;

create or replace function public.marketplace_admin_review_application(
  p_application_id uuid,p_decision text,p_admin_note text default null
) returns uuid
language plpgsql security definer set search_path=public as $$
declare v_app public.marketplace_applications%rowtype; v_role text;
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_decision not in ('under_review','approved','rejected','suspended') then raise exception 'Invalid application decision'; end if;
  select * into v_app from public.marketplace_applications where id=p_application_id for update;
  if not found then raise exception 'Application not found'; end if;
  update public.marketplace_applications set status=p_decision,admin_note=left(coalesce(p_admin_note,''),2000),
    reviewed_by=auth.uid(),reviewed_at=now(),updated_at=now() where id=p_application_id;
  if p_decision='approved' then
    select role into v_role from public.profiles where id=v_app.applicant_id;
    -- A student becomes a teacher only as the result of an explicit administrator approval.
    if v_role='student' then
      update public.profiles set role='teacher' where id=v_app.applicant_id;
      v_role:='teacher';
    end if;
    if v_role='teacher' then
      insert into public.marketplace_teacher_profiles(
        user_id,slug,full_name,country,city,biography,teaching_philosophy,languages,years_experience,status,is_published
      ) values (
        v_app.applicant_id,
        coalesce(nullif(trim(both '-' from lower(regexp_replace(trim(v_app.full_name),'[^a-zA-Z0-9]+','-','g'))),''),'teacher')||'-'||substr(replace(v_app.applicant_id::text,'-',''),1,6),
        v_app.full_name,v_app.country,v_app.city,v_app.biography,v_app.methodology,v_app.languages,v_app.years_experience,
        'approved',false
      ) on conflict(user_id) do nothing;
    end if;
    insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
    values(v_app.applicant_id,'application:'||v_app.id::text||':approved','application_approved','Marketplace application approved',
      'Your marketplace application was approved. Complete and publish your teaching profile to appear in Find a Teacher.',
      'application',v_app.id) on conflict(event_key) do nothing;
  elsif p_decision='rejected' or p_decision='suspended' then
    insert into public.marketplace_notifications(user_id,event_key,event_type,title,message,entity_type,entity_id)
    values(v_app.applicant_id,'application:'||v_app.id::text||':'||p_decision,'application_'||p_decision,'Marketplace application update',
      'There is an update to your marketplace application. Open Become a Teacher to review the status.','application',v_app.id)
    on conflict(event_key) do nothing;
  end if;
  return p_application_id;
end $$;

create or replace function public.marketplace_admin_set_teacher_status(
  p_teacher_profile_id uuid,p_status text,p_verified boolean default null,p_featured boolean default null
) returns uuid
language plpgsql security definer set search_path=public as $$
begin
  if not public.is_admin() then raise exception 'Administrator access required'; end if;
  if p_status not in ('draft','pending','approved','rejected','suspended') then raise exception 'Invalid teacher status'; end if;
  update public.marketplace_teacher_profiles set
    status=p_status,
    is_verified=coalesce(p_verified,is_verified),
    is_featured=coalesce(p_featured,is_featured),
    is_published=case when p_status in ('suspended','rejected') then false else is_published end,
    approved_by=case when p_status='approved' then auth.uid() else approved_by end,
    approved_at=case when p_status='approved' then now() else approved_at end,
    updated_at=now()
  where id=p_teacher_profile_id;
  if not found then raise exception 'Teacher profile not found'; end if;
  return p_teacher_profile_id;
end $$;

-- RLS on every marketplace table.
alter table public.marketplace_settings enable row level security;
alter table public.marketplace_teacher_profiles enable row level security;
alter table public.marketplace_teacher_subjects enable row level security;
alter table public.marketplace_teacher_qualifications enable row level security;
alter table public.marketplace_teacher_experience enable row level security;
alter table public.marketplace_lesson_packages enable row level security;
alter table public.marketplace_availability enable row level security;
alter table public.marketplace_blocked_dates enable row level security;
alter table public.marketplace_applications enable row level security;
alter table public.marketplace_bookings enable row level security;
alter table public.marketplace_reviews enable row level security;
alter table public.marketplace_favorites enable row level security;
alter table public.marketplace_payments enable row level security;
alter table public.marketplace_commissions enable row level security;
alter table public.marketplace_payouts enable row level security;
alter table public.marketplace_reports enable row level security;
alter table public.marketplace_notifications enable row level security;

drop policy if exists marketplace_settings_read on public.marketplace_settings;
create policy marketplace_settings_read on public.marketplace_settings for select to anon,authenticated using (true);
drop policy if exists marketplace_settings_admin_update on public.marketplace_settings;
create policy marketplace_settings_admin_update on public.marketplace_settings for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists marketplace_teacher_profiles_public_read on public.marketplace_teacher_profiles;
create policy marketplace_teacher_profiles_public_read on public.marketplace_teacher_profiles for select to anon,authenticated
using ((status='approved' and is_published) or user_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_teacher_profiles_teacher_insert on public.marketplace_teacher_profiles;
create policy marketplace_teacher_profiles_teacher_insert on public.marketplace_teacher_profiles for insert to authenticated
with check (user_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='teacher')
  and status='draft' and not is_verified and not is_published and not is_featured);
drop policy if exists marketplace_teacher_profiles_owner_update on public.marketplace_teacher_profiles;
create policy marketplace_teacher_profiles_owner_update on public.marketplace_teacher_profiles for update to authenticated
using (user_id=auth.uid() or public.is_admin()) with check (user_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_teacher_profiles_admin_delete on public.marketplace_teacher_profiles;
create policy marketplace_teacher_profiles_admin_delete on public.marketplace_teacher_profiles for delete to authenticated using (public.is_admin());

drop policy if exists marketplace_subjects_read on public.marketplace_teacher_subjects;
create policy marketplace_subjects_read on public.marketplace_teacher_subjects for select to anon,authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and ((t.status='approved' and t.is_published) or t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_subjects_manage on public.marketplace_teacher_subjects;
create policy marketplace_subjects_manage on public.marketplace_teacher_subjects for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_qualifications_read on public.marketplace_teacher_qualifications;
create policy marketplace_qualifications_read on public.marketplace_teacher_qualifications for select to anon,authenticated
using ((is_public and exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.status='approved' and t.is_published))
  or exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_qualifications_manage on public.marketplace_teacher_qualifications;
create policy marketplace_qualifications_manage on public.marketplace_teacher_qualifications for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_experience_read on public.marketplace_teacher_experience;
create policy marketplace_experience_read on public.marketplace_teacher_experience for select to anon,authenticated
using ((is_public and exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.status='approved' and t.is_published))
  or exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_experience_manage on public.marketplace_teacher_experience;
create policy marketplace_experience_manage on public.marketplace_teacher_experience for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_packages_public_read on public.marketplace_lesson_packages;
create policy marketplace_packages_public_read on public.marketplace_lesson_packages for select to anon,authenticated
using ((is_active and exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.status='approved' and t.is_published))
  or exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_packages_manage on public.marketplace_lesson_packages;
create policy marketplace_packages_manage on public.marketplace_lesson_packages for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_availability_read on public.marketplace_availability;
create policy marketplace_availability_read on public.marketplace_availability for select to anon,authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and ((t.status='approved' and t.is_published) or t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_availability_manage on public.marketplace_availability;
create policy marketplace_availability_manage on public.marketplace_availability for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_blocked_dates_read on public.marketplace_blocked_dates;
create policy marketplace_blocked_dates_read on public.marketplace_blocked_dates for select to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));
drop policy if exists marketplace_blocked_dates_manage on public.marketplace_blocked_dates;
create policy marketplace_blocked_dates_manage on public.marketplace_blocked_dates for all to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and (t.user_id=auth.uid() or public.is_admin())));

drop policy if exists marketplace_applications_read_own_admin on public.marketplace_applications;
create policy marketplace_applications_read_own_admin on public.marketplace_applications for select to authenticated
using (applicant_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_applications_insert_own on public.marketplace_applications;
create policy marketplace_applications_insert_own on public.marketplace_applications for insert to authenticated
with check (applicant_id=auth.uid() and exists(select 1 from public.profiles p where p.id=auth.uid() and p.role in ('teacher','student')));
drop policy if exists marketplace_applications_admin_update on public.marketplace_applications;
create policy marketplace_applications_admin_update on public.marketplace_applications for update to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists marketplace_bookings_read_participants on public.marketplace_bookings;
create policy marketplace_bookings_read_participants on public.marketplace_bookings for select to authenticated
using (student_id=auth.uid() or exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid()) or public.is_admin());

drop policy if exists marketplace_reviews_public_read on public.marketplace_reviews;
create policy marketplace_reviews_public_read on public.marketplace_reviews for select to anon,authenticated
using ((moderation_status='published' and exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.status='approved' and t.is_published))
  or student_id=auth.uid()
  or exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid())
  or public.is_admin());
drop policy if exists marketplace_reviews_student_insert on public.marketplace_reviews;
create policy marketplace_reviews_student_insert on public.marketplace_reviews for insert to authenticated
with check (student_id=auth.uid());
drop policy if exists marketplace_reviews_teacher_response on public.marketplace_reviews;
create policy marketplace_reviews_teacher_response on public.marketplace_reviews for update to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid()))
with check (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid()));
drop policy if exists marketplace_reviews_admin_moderate on public.marketplace_reviews;
create policy marketplace_reviews_admin_moderate on public.marketplace_reviews for all to authenticated
using (public.is_admin()) with check (public.is_admin());

drop policy if exists marketplace_favorites_owner on public.marketplace_favorites;
create policy marketplace_favorites_owner on public.marketplace_favorites for all to authenticated
using (student_id=auth.uid() or public.is_admin())
with check (student_id=auth.uid() or public.is_admin());

drop policy if exists marketplace_payments_read_own_admin on public.marketplace_payments;
create policy marketplace_payments_read_own_admin on public.marketplace_payments for select to authenticated
using (payer_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_commissions_read_teacher_admin on public.marketplace_commissions;
create policy marketplace_commissions_read_teacher_admin on public.marketplace_commissions for select to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid()) or public.is_admin());
drop policy if exists marketplace_payouts_read_teacher_admin on public.marketplace_payouts;
create policy marketplace_payouts_read_teacher_admin on public.marketplace_payouts for select to authenticated
using (exists(select 1 from public.marketplace_teacher_profiles t where t.id=teacher_profile_id and t.user_id=auth.uid()) or public.is_admin());

drop policy if exists marketplace_reports_insert_own on public.marketplace_reports;
create policy marketplace_reports_insert_own on public.marketplace_reports for insert to authenticated with check (reporter_id=auth.uid());
drop policy if exists marketplace_reports_read_own_admin on public.marketplace_reports;
create policy marketplace_reports_read_own_admin on public.marketplace_reports for select to authenticated using (reporter_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_reports_admin_update on public.marketplace_reports;
create policy marketplace_reports_admin_update on public.marketplace_reports for update to authenticated using (public.is_admin()) with check (public.is_admin());

drop policy if exists marketplace_notifications_read_own on public.marketplace_notifications;
create policy marketplace_notifications_read_own on public.marketplace_notifications for select to authenticated using (user_id=auth.uid() or public.is_admin());
drop policy if exists marketplace_notifications_mark_read on public.marketplace_notifications;
create policy marketplace_notifications_mark_read on public.marketplace_notifications for update to authenticated
using (user_id=auth.uid()) with check (user_id=auth.uid());

-- Explicit Data API grants: new public tables are not automatically exposed on current Supabase projects.
grant select on public.marketplace_settings,public.marketplace_teacher_profiles,public.marketplace_teacher_subjects,
  public.marketplace_teacher_qualifications,public.marketplace_teacher_experience,public.marketplace_lesson_packages,
  public.marketplace_availability,public.marketplace_reviews to anon,authenticated;
grant select,insert,update,delete on public.marketplace_teacher_profiles,public.marketplace_teacher_subjects,
  public.marketplace_teacher_qualifications,public.marketplace_teacher_experience,public.marketplace_lesson_packages,
  public.marketplace_availability,public.marketplace_blocked_dates,public.marketplace_applications,
  public.marketplace_favorites,public.marketplace_reports,public.marketplace_notifications to authenticated;
grant select on public.marketplace_bookings,public.marketplace_payments,public.marketplace_commissions,public.marketplace_payouts to authenticated;
grant update on public.marketplace_notifications to authenticated;
grant update on public.marketplace_reviews to authenticated;
grant update on public.marketplace_settings to authenticated;

-- Sensitive state changes happen only through authenticated, authorization-checked RPCs.
revoke all on function public.marketplace_create_booking(uuid,uuid,timestamptz,text,text) from public,anon;
grant execute on function public.marketplace_create_booking(uuid,uuid,timestamptz,text,text) to authenticated;
revoke all on function public.marketplace_set_booking_status(uuid,text,text) from public,anon;
grant execute on function public.marketplace_set_booking_status(uuid,text,text) to authenticated;
revoke all on function public.marketplace_admin_review_application(uuid,text,text) from public,anon;
grant execute on function public.marketplace_admin_review_application(uuid,text,text) to authenticated;
revoke all on function public.marketplace_admin_set_teacher_status(uuid,text,boolean,boolean) from public,anon;
grant execute on function public.marketplace_admin_set_teacher_status(uuid,text,boolean,boolean) to authenticated;
revoke all on function public.marketplace_review_rating_summary(uuid) from public;
grant execute on function public.marketplace_review_rating_summary(uuid) to anon,authenticated;

-- Private certificate storage; paths must start with the authenticated applicant's UUID.
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('marketplace-certificates','marketplace-certificates',false,10485760,
  array['application/pdf','image/jpeg','image/png']::text[])
on conflict(id) do update set public=false,file_size_limit=10485760,
  allowed_mime_types=array['application/pdf','image/jpeg','image/png']::text[];

drop policy if exists marketplace_certificates_read_owner_admin on storage.objects;
create policy marketplace_certificates_read_owner_admin on storage.objects for select to authenticated
using (bucket_id='marketplace-certificates' and (split_part(name,'/',1)=auth.uid()::text or public.is_admin()));
drop policy if exists marketplace_certificates_insert_owner on storage.objects;
create policy marketplace_certificates_insert_owner on storage.objects for insert to authenticated
with check (bucket_id='marketplace-certificates' and split_part(name,'/',1)=auth.uid()::text);
drop policy if exists marketplace_certificates_update_owner on storage.objects;
create policy marketplace_certificates_update_owner on storage.objects for update to authenticated
using (bucket_id='marketplace-certificates' and split_part(name,'/',1)=auth.uid()::text)
with check (bucket_id='marketplace-certificates' and split_part(name,'/',1)=auth.uid()::text);
drop policy if exists marketplace_certificates_delete_owner_admin on storage.objects;
create policy marketplace_certificates_delete_owner_admin on storage.objects for delete to authenticated
using (bucket_id='marketplace-certificates' and (split_part(name,'/',1)=auth.uid()::text or public.is_admin()));
