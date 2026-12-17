create or replace function public.admin_upsert_language_exam(
 p_language text,p_level text,p_version text,p_title text,p_content jsonb,p_keys jsonb,p_publish boolean default false
) returns uuid language plpgsql security definer set search_path=''
as $$
declare v_id uuid;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
 if p_language not in ('English','French') or p_version not in ('A','B','C') or nullif(btrim(p_level),'') is null then raise exception 'Invalid language, level or version'; end if;
 if jsonb_array_length(coalesce(p_content->'grammar','[]'::jsonb))<>20
 or jsonb_array_length(coalesce(p_content->'reading'->'questions','[]'::jsonb))<>10
 or jsonb_array_length(coalesce(p_content->'writingThemes','[]'::jsonb))<>5
 or jsonb_array_length(coalesce(p_content->'speakingThemes','[]'::jsonb))<>5 then
 raise exception 'Exam must contain exactly 20 grammar questions, 10 reading questions, 5 writing themes and 5 speaking themes';
 end if;
 if jsonb_object_length(coalesce(p_keys->'grammar','{}'::jsonb))<>20 or jsonb_object_length(coalesce(p_keys->'reading','{}'::jsonb))<>10 then
 raise exception 'Answer key must contain 20 grammar and 10 reading answers';
 end if;
 if exists(select 1 from jsonb_array_elements(p_content->'grammar') q
 where nullif(q->>'id','') is null or nullif(q->>'prompt','') is null
 or case when jsonb_typeof(q->'options')='array' then jsonb_array_length(q->'options')<>4 else true end
 or not (p_keys->'grammar' ? (q->>'id'))) then
 raise exception 'Every grammar question needs an ID, prompt, four options and a matching answer key';
 end if;
 if exists(select 1 from jsonb_array_elements(p_content->'reading'->'questions') q
 where nullif(q->>'id','') is null or nullif(q->>'prompt','') is null
 or case when jsonb_typeof(q->'options')='array' then jsonb_array_length(q->'options')<>4 else true end
 or not (p_keys->'reading' ? (q->>'id'))) then
 raise exception 'Every reading question needs an ID, prompt, four options and a matching answer key';
 end if;
 if exists(select 1 from jsonb_each_text(p_keys->'grammar') k where k.value not in ('0','1','2','3'))
 or exists(select 1 from jsonb_each_text(p_keys->'reading') k where k.value not in ('0','1','2','3')) then
 raise exception 'Correct answer indexes must be between 0 and 3';
 end if;
 if exists(select 1 from jsonb_array_elements(p_content->'writingThemes') t where nullif(t->>'title','') is null or nullif(t->>'instructions','') is null)
 or exists(select 1 from jsonb_array_elements(p_content->'speakingThemes') t where nullif(t->>'title','') is null or nullif(t->>'instructions','') is null) then
 raise exception 'Every writing and speaking theme needs a title and instructions';
 end if;
 if nullif(p_content->'reading'->>'passage','') is null then raise exception 'Reading passage is required'; end if;
 insert into public.language_exams(language,level,version,title,content,status,published_at,updated_at)
 values(p_language,p_level,p_version,p_title,p_content,case when p_publish then 'published' else 'draft' end,case when p_publish then now() else null end,now())
 on conflict(language,level,version) do update set title=excluded.title,content=excluded.content,status=excluded.status,published_at=excluded.published_at,updated_at=now()
 returning id into v_id;
 insert into private.language_exam_answer_keys(exam_id,keys,updated_at) values(v_id,p_keys,now())
 on conflict(exam_id) do update set keys=excluded.keys,updated_at=now();
 return v_id;
end;
$$;
revoke execute on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) from anon,public;
grant execute on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) to authenticated;