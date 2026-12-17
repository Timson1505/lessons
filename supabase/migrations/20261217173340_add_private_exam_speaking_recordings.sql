insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('language-exam-audio','language-exam-audio',false,20971520,array['audio/webm','audio/ogg','audio/mp4','audio/mpeg','audio/wav'])
on conflict(id) do update set public=false,file_size_limit=20971520,allowed_mime_types=excluded.allowed_mime_types;
drop policy if exists "Students upload own exam recordings" on storage.objects;
create policy "Students upload own exam recordings" on storage.objects for insert to authenticated
with check(bucket_id='language-exam-audio' and (storage.foldername(name))[1]=auth.uid()::text);
drop policy if exists "Students and assigned teachers read exam recordings" on storage.objects;
create policy "Students and assigned teachers read exam recordings" on storage.objects for select to authenticated
using(bucket_id='language-exam-audio' and (
 (storage.foldername(name))[1]=auth.uid()::text or public.is_admin()
 or exists(select 1 from public.teacher_students ts where ts.teacher_id=auth.uid()
 and ts.student_id=((storage.foldername(name))[1])::uuid and ts.status='active')
));
drop policy if exists "Students delete own exam recordings" on storage.objects;
create policy "Students delete own exam recordings" on storage.objects for delete to authenticated
using(bucket_id='language-exam-audio' and (storage.foldername(name))[1]=auth.uid()::text);