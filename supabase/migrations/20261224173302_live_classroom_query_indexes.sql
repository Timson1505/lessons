create index if not exists live_class_attendance_class_seen_idx on public.live_class_attendance(class_id,last_seen_at);
create index if not exists live_class_materials_class_idx on public.live_class_materials(class_id);
