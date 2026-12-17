create schema if not exists private;
revoke all on schema private from public, anon, authenticated;
create table if not exists public.language_exams (
 id uuid primary key default gen_random_uuid(),
 language text not null check(language in ('English','French')),
 level text not null, version text not null check(version in ('A','B','C')),
 title text not null, content jsonb not null,
 status text not null default 'draft' check(status in ('draft','published','archived')),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), published_at timestamptz,
 unique(language,level,version)
);
create table if not exists private.language_exam_answer_keys(
 exam_id uuid primary key references public.language_exams(id) on delete cascade,
 keys jsonb not null, updated_at timestamptz not null default now()
);
create table if not exists public.language_exam_attempts(
 id uuid primary key default gen_random_uuid(), exam_id uuid not null references public.language_exams(id),
 student_id uuid not null references auth.users(id) on delete cascade,
 version text not null check(version in ('A','B','C')), answers jsonb not null default '{}'::jsonb,
 writing_choice integer check(writing_choice between 1 and 5), writing_response text,
 speaking_choice integer check(speaking_choice between 1 and 5), speaking_response text, audio_path text,
 grammar_score integer not null default 0 check(grammar_score between 0 and 20),
 reading_score integer not null default 0 check(reading_score between 0 and 20),
 writing_score numeric(5,2), speaking_score numeric(5,2),
 status text not null default 'submitted' check(status in ('submitted','awaiting_assessment','assessed')),
 submitted_at timestamptz not null default now(), assessed_at timestamptz, unique(id,student_id)
);
create table if not exists public.language_exam_assessments(
 id uuid primary key default gen_random_uuid(), attempt_id uuid not null references public.language_exam_attempts(id) on delete cascade,
 assessor_id uuid not null references auth.users(id), writing_score numeric(5,2) check(writing_score between 0 and 30),
 speaking_score numeric(5,2) check(speaking_score between 0 and 30), writing_feedback text not null default '',
 speaking_feedback text not null default '', rubric jsonb not null default '{}'::jsonb,
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(), unique(attempt_id)
);
create or replace function public.can_access_language_exam(p_level text) returns boolean
language sql stable security definer set search_path=''
as $$
 select auth.uid() is not null and (
  exists(select 1 from public.profiles p where p.id=auth.uid() and p.role='admin')
  or exists(select 1 from public.profiles p join public.lesson_access_requests lar on lar.user_id=p.id
   where p.id=auth.uid() and p.role in ('teacher','student') and lar.status='approved'
   and lar.approved_levels @> array[p_level]::text[] and (lar.expires_at is null or lar.expires_at>now()))
 );
$$;
revoke all on function public.can_access_language_exam(text) from public;
grant execute on function public.can_access_language_exam(text) to authenticated;
alter table public.language_exams enable row level security;
alter table private.language_exam_answer_keys enable row level security;
alter table public.language_exam_attempts enable row level security;
alter table public.language_exam_assessments enable row level security;
create policy "Published exams visible to entitled users" on public.language_exams for select to authenticated
using(status='published' and public.can_access_language_exam(level));
create policy "Admins manage exams" on public.language_exams for all to authenticated
using(public.is_admin()) with check(public.is_admin());
create policy "Students view own exam attempts" on public.language_exam_attempts for select to authenticated
using(student_id=auth.uid() or public.is_admin() or exists(
 select 1 from public.teacher_students ts where ts.teacher_id=auth.uid() and ts.student_id=language_exam_attempts.student_id and ts.status='active'));
create policy "Students view own exam assessments" on public.language_exam_assessments for select to authenticated
using(exists(select 1 from public.language_exam_attempts a where a.id=attempt_id and (
 a.student_id=auth.uid() or public.is_admin() or exists(select 1 from public.teacher_students ts
 where ts.teacher_id=auth.uid() and ts.student_id=a.student_id and ts.status='active'))));
create policy "Teachers assess connected students" on public.language_exam_assessments for insert to authenticated
with check(assessor_id=auth.uid() and (public.is_admin() or exists(
 select 1 from public.language_exam_attempts a join public.teacher_students ts on ts.student_id=a.student_id
 where a.id=attempt_id and ts.teacher_id=auth.uid() and ts.status='active')));
create policy "Teachers update connected student assessments" on public.language_exam_assessments for update to authenticated
using(assessor_id=auth.uid() and (public.is_admin() or exists(
 select 1 from public.language_exam_attempts a join public.teacher_students ts on ts.student_id=a.student_id
 where a.id=attempt_id and ts.teacher_id=auth.uid() and ts.status='active')))
with check(assessor_id=auth.uid());
grant select on public.language_exams,public.language_exam_attempts,public.language_exam_assessments to authenticated;
grant insert,update on public.language_exam_assessments to authenticated;
grant all on public.language_exams,public.language_exam_attempts,public.language_exam_assessments to service_role;
grant all on private.language_exam_answer_keys to service_role;
create or replace function public.submit_language_exam(
 p_exam_id uuid,p_answers jsonb,p_writing_choice integer,p_writing_response text,
 p_speaking_choice integer,p_speaking_response text,p_audio_path text default null
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_exam public.language_exams%rowtype; v_keys jsonb; v_attempt_id uuid;
 v_grammar integer:=0; v_reading integer:=0; v_q record; v_expected text; v_actual text;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select * into v_exam from public.language_exams where id=p_exam_id and status='published';
 if not found then raise exception 'Exam is unavailable'; end if;
 if not public.can_access_language_exam(v_exam.level) then raise exception 'You do not have access to this exam level'; end if;
 if p_writing_choice not between 1 and 5 or p_speaking_choice not between 1 and 5 then raise exception 'Choose one writing theme and one speaking theme'; end if;
 if length(coalesce(p_writing_response,''))<20 then raise exception 'Writing response is too short'; end if;
 if length(coalesce(p_speaking_response,''))<10 and coalesce(p_audio_path,'')='' then raise exception 'Submit a speaking response or recording'; end if;
 select keys into v_keys from private.language_exam_answer_keys where exam_id=p_exam_id;
 if v_keys is null then raise exception 'Answer key is not configured'; end if;
 for v_q in select key,value from jsonb_each(coalesce(v_keys->'grammar','{}'::jsonb)) loop
  v_expected:=v_q.value::text; v_actual:=coalesce(p_answers->'grammar'->>v_q.key,'');
  if v_actual=v_expected then v_grammar:=v_grammar+1; end if;
 end loop;
 for v_q in select key,value from jsonb_each(coalesce(v_keys->'reading','{}'::jsonb)) loop
  v_expected:=v_q.value::text; v_actual:=coalesce(p_answers->'reading'->>v_q.key,'');
  if v_actual=v_expected then v_reading:=v_reading+2; end if;
 end loop;
 insert into public.language_exam_attempts(exam_id,student_id,version,answers,writing_choice,writing_response,
 speaking_choice,speaking_response,audio_path,grammar_score,reading_score,status)
 values(p_exam_id,auth.uid(),v_exam.version,coalesce(p_answers,'{}'::jsonb),p_writing_choice,p_writing_response,
 p_speaking_choice,p_speaking_response,nullif(p_audio_path,''),least(v_grammar,20),least(v_reading,20),'awaiting_assessment')
 returning id into v_attempt_id;
 return jsonb_build_object('attempt_id',v_attempt_id,'grammar_score',least(v_grammar,20),'reading_score',least(v_reading,20),
 'writing_status','pending_teacher_assessment','speaking_status','pending_teacher_assessment');
end;
$$;
revoke all on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) from public;
grant execute on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) to authenticated;