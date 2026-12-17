create or replace function public.can_access_language_exam(p_level text) returns boolean
language sql stable security definer set search_path=''
as $$ select auth.uid() is not null and private.user_lesson_levels(auth.uid()) @> array[p_level]::text[]; $$;
revoke all on function public.can_access_language_exam(text) from public,anon;
grant execute on function public.can_access_language_exam(text) to authenticated;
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
 if v_keys is null or jsonb_object_length(coalesce(v_keys->'grammar','{}'::jsonb))<>20 or jsonb_object_length(coalesce(v_keys->'reading','{}'::jsonb))<>10 then raise exception 'The examination answer key is incomplete'; end if;
 if jsonb_object_length(coalesce(p_answers->'grammar','{}'::jsonb))<>20 or jsonb_object_length(coalesce(p_answers->'reading','{}'::jsonb))<>10 then raise exception 'Answer all 20 grammar and 10 reading questions before submitting'; end if;
 for v_q in select key,value from jsonb_each(v_keys->'grammar') loop
  v_expected:=v_q.value::text; v_actual:=coalesce(p_answers->'grammar'->>v_q.key,''); if v_actual=v_expected then v_grammar:=v_grammar+1; end if;
 end loop;
 for v_q in select key,value from jsonb_each(v_keys->'reading') loop
  v_expected:=v_q.value::text; v_actual:=coalesce(p_answers->'reading'->>v_q.key,''); if v_actual=v_expected then v_reading:=v_reading+2; end if;
 end loop;
 insert into public.language_exam_attempts(exam_id,student_id,version,answers,writing_choice,writing_response,speaking_choice,speaking_response,audio_path,grammar_score,reading_score,status)
 values(p_exam_id,auth.uid(),v_exam.version,coalesce(p_answers,'{}'::jsonb),p_writing_choice,p_writing_response,p_speaking_choice,p_speaking_response,nullif(p_audio_path,''),least(v_grammar,20),least(v_reading,20),'awaiting_assessment')
 returning id into v_attempt_id;
 return jsonb_build_object('attempt_id',v_attempt_id,'grammar_score',least(v_grammar,20),'reading_score',least(v_reading,20),'writing_status','pending_teacher_assessment','speaking_status','pending_teacher_assessment');
end; $$;
revoke all on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) from public,anon;
grant execute on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) to authenticated;