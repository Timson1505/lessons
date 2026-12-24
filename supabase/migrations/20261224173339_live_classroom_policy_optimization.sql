drop policy live_class_participants_manage on public.live_class_participants;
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

drop policy live_class_materials_manage on public.live_class_materials;
create policy live_class_materials_insert_manage on public.live_class_materials
for insert to authenticated with check (private.live_class_can_manage(class_id) and uploaded_by=(select auth.uid()));
create policy live_class_materials_update_manage on public.live_class_materials
for update to authenticated using (private.live_class_can_manage(class_id))
with check (private.live_class_can_manage(class_id) and uploaded_by=(select auth.uid()));
create policy live_class_materials_delete_manage on public.live_class_materials
for delete to authenticated using (private.live_class_can_manage(class_id));

drop policy live_class_assignments_manage on public.live_class_assignments;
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
