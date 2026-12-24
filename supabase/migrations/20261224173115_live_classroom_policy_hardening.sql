grant usage on schema private to authenticated;
revoke all on schema private from anon;

create or replace function private.live_class_is_student(p_user_id uuid)
returns boolean language sql stable security definer
set search_path = pg_catalog, public, private
as $$
  select exists (select 1 from public.profiles p where p.id=p_user_id and p.role='student');
$$;
revoke all on function private.live_class_is_student(uuid) from public, anon;
grant execute on function private.live_class_is_student(uuid) to authenticated;

drop policy live_class_participants_manage on public.live_class_participants;
create policy live_class_participants_manage on public.live_class_participants
for all to authenticated using (private.live_class_can_manage(class_id))
with check (
  private.live_class_can_manage(class_id)
  and (private.live_class_is_student(user_id) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
  and (
    exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin')
    or exists(select 1 from public.live_classes c join public.teacher_students ts
      on ts.teacher_id=c.teacher_id and ts.student_id=user_id and ts.status='active' where c.id=class_id)
  )
);

drop policy live_class_assignments_manage on public.live_class_assignments;
create policy live_class_assignments_manage on public.live_class_assignments
for all to authenticated using (private.live_class_can_manage(class_id))
with check (
  private.live_class_can_manage(class_id)
  and (teacher_id=(select auth.uid()) or exists(select 1 from public.profiles p where p.id=(select auth.uid()) and p.role='admin'))
);

drop policy live_class_material_storage_delete on storage.objects;
create policy live_class_material_storage_delete on storage.objects
for delete to authenticated using (
  bucket_id='live-classroom-materials' and case
    when (storage.foldername(name))[1] ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    then private.live_class_can_manage(((storage.foldername(name))[1])::uuid) else false end
);
