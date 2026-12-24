create or replace function public.admin_upsert_language_exam(
 p_language text,p_level text,p_version text,p_title text,p_content jsonb,p_keys jsonb,p_publish boolean default false
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
 if p_language not in ('English','French') or p_version not in ('A','B','C') then raise exception 'Invalid language or version'; end if;
 if jsonb_array_length(coalesce(p_content->'grammar','[]'::jsonb))<>20
 or jsonb_array_length(coalesce(p_content->'reading'->'questions','[]'::jsonb))<>10
 or jsonb_array_length(coalesce(p_content->'writingThemes','[]'::jsonb))<>5
 or jsonb_array_length(coalesce(p_content->'speakingThemes','[]'::jsonb))<>5 then
 raise exception 'Exam must contain exactly 20 grammar questions, 10 reading questions, 5 writing themes and 5 speaking themes';
 end if;
 insert into public.language_exams(language,level,version,title,content,status,published_at,updated_at)
 values(p_language,p_level,p_version,p_title,p_content,case when p_publish then 'published' else 'draft' end,
 case when p_publish then now() else null end,now())
 on conflict(language,level,version) do update set title=excluded.title,content=excluded.content,status=excluded.status,
 published_at=excluded.published_at,updated_at=now() returning id into v_id;
 insert into private.language_exam_answer_keys(exam_id,keys,updated_at) values(v_id,p_keys,now())
 on conflict(exam_id) do update set keys=excluded.keys,updated_at=now();
 return v_id;
end;
$$;
revoke all on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) from public;
grant execute on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) to authenticated;
create or replace function public.teacher_assess_language_exam(
 p_attempt_id uuid,p_writing_score numeric,p_speaking_score numeric,
 p_writing_feedback text default '',p_speaking_feedback text default '',p_rubric jsonb default '{}'::jsonb
) returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_student uuid; v_id uuid;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 select student_id into v_student from public.language_exam_attempts where id=p_attempt_id;
 if v_student is null then raise exception 'Attempt not found'; end if;
 if not public.is_admin() and not exists(select 1 from public.teacher_students ts
 where ts.teacher_id=auth.uid() and ts.student_id=v_student and ts.status='active') then
 raise exception 'You may assess only your connected students'; end if;
 if p_writing_score not between 0 and 30 or p_speaking_score not between 0 and 30 then
 raise exception 'Scores must be between 0 and 30'; end if;
 insert into public.language_exam_assessments(attempt_id,assessor_id,writing_score,speaking_score,writing_feedback,speaking_feedback,rubric)
 values(p_attempt_id,auth.uid(),p_writing_score,p_speaking_score,coalesce(p_writing_feedback,''),coalesce(p_speaking_feedback,''),coalesce(p_rubric,'{}'::jsonb))
 on conflict(attempt_id) do update set assessor_id=excluded.assessor_id,writing_score=excluded.writing_score,
 speaking_score=excluded.speaking_score,writing_feedback=excluded.writing_feedback,speaking_feedback=excluded.speaking_feedback,
 rubric=excluded.rubric,updated_at=now() returning id into v_id;
 update public.language_exam_attempts set writing_score=p_writing_score,speaking_score=p_speaking_score,status='assessed',assessed_at=now()
 where id=p_attempt_id;
 return jsonb_build_object('assessment_id',v_id,'status','assessed');
end;
$$;
revoke all on function public.teacher_assess_language_exam(uuid,numeric,numeric,text,text,jsonb) from public;
grant execute on function public.teacher_assess_language_exam(uuid,numeric,numeric,text,text,jsonb) to authenticated;