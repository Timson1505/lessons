-- Timson's Live Classroom foundation. Additive: preserves all existing LMS tables and records.
create schema if not exists private;
grant usage on schema private to authenticated;
revoke all on schema private from anon;

create table public.live_classes (
  id uuid primary key default gen_random_uuid(),
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 3 and 160),
  description text not null default '' check (char_length(description) <= 4000),
  subject text not null check (subject in ('English','French','Mathematics','Biology','Chemistry')),
  level text not null check (char_length(btrim(level)) between 1 and 80),
  class_type text not null check (class_type in ('individual','group','open_group','trial')),
  scheduled_start timestamptz not null,
  scheduled_end timestamptz not null,
  timezone text not null default 'UTC',
  status text not null default 'scheduled' check (status in ('scheduled','live','completed','cancelled','missed')),
  livekit_room_name text not null unique default ('timson-live-' || replace(gen_random_uuid()::text,'-','')),
  linked_lesson_path text,
  max_participants integer not null default 10 check (max_participants between 2 and 50),
  recording_enabled boolean not null default false,
  created_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint live_classes_valid_interval check (scheduled_end > scheduled_start),
  constraint live_classes_future_start check (scheduled_start > created_at - interval '1 minute')
);

create table public.live_class_participants (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  invitation_status text not null default 'invited' check (invitation_status in ('invited','accepted','declined')),
  invited_by uuid not null references public.profiles(id) on delete restrict,
  created_at timestamptz not null default now(),
  unique(class_id,user_id)
);

create table public.live_class_attendance (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  first_joined_at timestamptz not null default now(),
  last_seen_at timestamptz,
  last_left_at timestamptz,
  total_duration_seconds integer not null default 0 check (total_duration_seconds >= 0),
  attendance_status text not null default 'present' check (attendance_status in ('present','late','absent','left_early')),
  updated_at timestamptz not null default now(),
  unique(class_id,user_id)
);

create table public.live_class_messages (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete restrict,
  message text not null check (char_length(btrim(message)) between 1 and 3000),
  created_at timestamptz not null default now()
);

create table public.live_class_materials (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  uploaded_by uuid not null references public.profiles(id) on delete restrict,
  file_name text not null check (char_length(file_name) between 1 and 255),
  storage_path text not null unique,
  file_type text,
  created_at timestamptz not null default now()
);

create table public.live_class_assignments (
  id uuid primary key default gen_random_uuid(),
  class_id uuid not null references public.live_classes(id) on delete cascade,
  teacher_id uuid not null references public.profiles(id) on delete restrict,
  title text not null check (char_length(btrim(title)) between 3 and 160),
  description text not null default '' check (char_length(description) <= 5000),
  due_at timestamptz,
  created_at timestamptz not null default now()
);

create table public.live_class_submissions (
  id uuid primary key default gen_random_uuid(),
  assignment_id uuid not null references public.live_class_assignments(id) on delete cascade,
  student_id uuid not null references public.profiles(id) on delete cascade,
  submission_content text not null default '' check (char_length(submission_content) <= 10000),
  file_path text,
  grade numeric(5,2) check (grade is null or grade between 0 and 100),
  teacher_feedback text,
  submitted_at timestamptz not null default now(),
  evaluated_at timestamptz,
  unique(assignment_id,student_id)
);

create index live_classes_teacher_start_idx on public.live_classes(teacher_id,scheduled_start);
create index live_classes_status_start_idx on public.live_classes(status,scheduled_start);
create index live_class_participants_user_idx on public.live_class_participants(user_id,class_id);
create index live_class_attendance_user_idx on public.live_class_attendance(user_id,class_id);
create index live_class_attendance_class_seen_idx on public.live_class_attendance(class_id,last_seen_at);
create index live_class_materials_class_idx on public.live_class_materials(class_id);
create index live_class_messages_class_created_idx on public.live_class_messages(class_id,created_at);
create index live_class_assignments_class_idx on public.live_class_assignments(class_id,due_at);
create index live_class_submissions_student_idx on public.live_class_submissions(student_id,submitted_at);

create or replace function private.live_class_can_access(p_class_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, private, auth
as $$
  select auth.uid() is not null and exists (
    select 1 from public.live_classes c join public.profiles me on me.id=auth.uid()
    where c.id=p_class_id and (
      me.role='admin' or c.teacher_id=auth.uid()
      or exists (select 1 from public.live_class_participants p
        where p.class_id=c.id and p.user_id=auth.uid()
        and p.invitation_status in ('invited','accepted'))
    )
  );
$$;

create or replace function private.live_class_can_manage(p_class_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, private, auth
as $$
  select auth.uid() is not null and exists (
    select 1 from public.live_classes c join public.profiles me on me.id=auth.uid()
    where c.id=p_class_id and (me.role='admin' or (me.role='teacher' and c.teacher_id=auth.uid()))
  );
$$;

create or replace function private.live_class_is_student(p_user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, private
as $$
  select exists (select 1 from public.profiles p where p.id=p_user_id and p.role='student');
$$;

revoke all on function private.live_class_can_access(uuid) from public, anon;
revoke all on function private.live_class_can_manage(uuid) from public, anon;
revoke all on function private.live_class_is_student(uuid) from public, anon;
grant execute on function private.live_class_can_access(uuid) to authenticated;
grant execute on function private.live_class_can_manage(uuid) to authenticated;
grant execute on function private.live_class_is_student(uuid) to authenticated;

alter table public.live_classes enable row level security;
alter table public.live_class_participants enable row level security;
alter table public.live_class_attendance enable row level security;
alter table public.live_class_messages enable row level security;
alter table public.live_class_materials enable row level security;
alter table public.live_class_assignments enable row level security;
alter table public.live_class_submissions enable row level security;

create policy live_classes_read_authorized on public.live_classes
for select to authenticated using (private.live_class_can_access(id));
create policy live_classes_create_teacher_or_admin on public.live_classes
for insert to authenticated with check (
  created_by=(select auth.uid()) and (
    (teacher_id=(select auth.uid()) and exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='teacher'))
    or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')
  )
);
create policy live_classes_update_owner_or_admin on public.live_classes
for update to authenticated using (private.live_class_can_manage(id))
with check (private.live_class_can_manage(id));
create policy live_classes_delete_owner_or_admin on public.live_classes
for delete to authenticated using (private.live_class_can_manage(id));

create policy live_class_participants_read_authorized on public.live_class_participants
for select to authenticated using (private.live_class_can_access(class_id));
create policy live_class_participants_insert_manage on public.live_class_participants
for insert to authenticated with check (
  private.live_class_can_manage(class_id)
  and (private.live_class_is_student(user_id) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
  and (
    exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')
    or exists(select 1 from public.live_classes c join public.teacher_students ts
      on ts.teacher_id=c.teacher_id and ts.student_id=user_id and ts.status='active' where c.id=class_id)
  )
);
create policy live_class_participants_update_manage on public.live_class_participants
for update to authenticated using (private.live_class_can_manage(class_id))
with check (
  private.live_class_can_manage(class_id)
  and (private.live_class_is_student(user_id) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
  and (
    exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')
    or exists(select 1 from public.live_classes c join public.teacher_students ts
      on ts.teacher_id=c.teacher_id and ts.student_id=user_id and ts.status='active' where c.id=class_id)
  )
);
create policy live_class_participants_delete_manage on public.live_class_participants
for delete to authenticated using (private.live_class_can_manage(class_id));

create policy live_class_attendance_read_own_or_manager on public.live_class_attendance
for select to authenticated using (user_id=(select auth.uid()) or private.live_class_can_manage(class_id));
create policy live_class_messages_read_members on public.live_class_messages
for select to authenticated using (private.live_class_can_access(class_id));
create policy live_class_messages_send_members on public.live_class_messages
for insert to authenticated with check (sender_id=(select auth.uid()) and private.live_class_can_access(class_id));
create policy live_class_messages_delete_manager on public.live_class_messages
for delete to authenticated using (private.live_class_can_manage(class_id));

create policy live_class_materials_read_members on public.live_class_materials
for select to authenticated using (private.live_class_can_access(class_id));
create policy live_class_materials_insert_manage on public.live_class_materials
for insert to authenticated with check (private.live_class_can_manage(class_id) and uploaded_by=(select auth.uid()));
create policy live_class_materials_update_manage on public.live_class_materials
for update to authenticated using (private.live_class_can_manage(class_id))
with check (private.live_class_can_manage(class_id) and uploaded_by=(select auth.uid()));
create policy live_class_materials_delete_manage on public.live_class_materials
for delete to authenticated using (private.live_class_can_manage(class_id));

create policy live_class_assignments_read_members on public.live_class_assignments
for select to authenticated using (private.live_class_can_access(class_id));
create policy live_class_assignments_insert_manage on public.live_class_assignments
for insert to authenticated with check (
  private.live_class_can_manage(class_id)
  and (teacher_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
);
create policy live_class_assignments_update_manage on public.live_class_assignments
for update to authenticated using (private.live_class_can_manage(class_id))
with check (
  private.live_class_can_manage(class_id)
  and (teacher_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
);
create policy live_class_assignments_delete_manage on public.live_class_assignments
for delete to authenticated using (private.live_class_can_manage(class_id));

create policy live_class_submissions_read_own_or_manager on public.live_class_submissions
for select to authenticated using (
  student_id=(select auth.uid())
  or exists(select 1 from public.live_class_assignments a where a.id=assignment_id and private.live_class_can_manage(a.class_id))
);
create policy live_class_submissions_student_insert on public.live_class_submissions
for insert to authenticated with check (
  student_id=(select auth.uid()) and grade is null and teacher_feedback is null and evaluated_at is null
  and exists(select 1 from public.live_class_assignments a where a.id=assignment_id and private.live_class_can_access(a.class_id))
);
create policy live_class_submissions_manager_update on public.live_class_submissions
for update to authenticated using (
  exists(select 1 from public.live_class_assignments a where a.id=assignment_id and private.live_class_can_manage(a.class_id))
) with check (
  exists(select 1 from public.live_class_assignments a where a.id=assignment_id and private.live_class_can_manage(a.class_id))
);

grant select,insert,update,delete on public.live_classes to authenticated;
grant select,insert,update,delete on public.live_class_participants to authenticated;
grant select on public.live_class_attendance to authenticated;
grant select,insert,delete on public.live_class_messages to authenticated;
grant select,insert,update,delete on public.live_class_materials to authenticated;
grant select,insert,update,delete on public.live_class_assignments to authenticated;
grant select,insert,update on public.live_class_submissions to authenticated;

insert into storage.buckets (id,name,public,file_size_limit,allowed_mime_types)
values ('live-classroom-materials','live-classroom-materials',false,52428800,
array['application/pdf','image/jpeg','image/png','image/webp','application/vnd.openxmlformats-officedocument.presentationml.presentation','application/vnd.openxmlformats-officedocument.wordprocessingml.document','application/msword'])
on conflict(id) do update set public=false,file_size_limit=excluded.file_size_limit,allowed_mime_types=excluded.allowed_mime_types;

create policy live_class_material_storage_read on storage.objects
for select to authenticated using (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_access(((storage.foldername(name))[1])::uuid) else false end
);
create policy live_class_material_storage_insert on storage.objects
for insert to authenticated with check (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_manage(((storage.foldername(name))[1])::uuid) else false end
);
create policy live_class_material_storage_update on storage.objects
for update to authenticated using (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_manage(((storage.foldername(name))[1])::uuid) else false end
) with check (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_manage(((storage.foldername(name))[1])::uuid) else false end
);
create policy live_class_material_storage_delete on storage.objects
for delete to authenticated using (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_manage(((storage.foldername(name))[1])::uuid) else false end
);

do $$
begin
  if exists(select 1 from pg_publication where pubname='supabase_realtime')
     and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='live_class_messages') then
    alter publication supabase_realtime add table public.live_class_messages;
  end if;
end $$;
