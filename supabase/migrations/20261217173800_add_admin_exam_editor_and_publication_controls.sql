create or replace function public.admin_list_language_exams()
returns table(id uuid,language text,level text,version text,title text,status text,updated_at timestamptz,grammar_count integer,reading_count integer,writing_count integer,speaking_count integer)
language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
 return query select e.id,e.language,e.level,e.version,e.title,e.status,e.updated_at,
  jsonb_array_length(coalesce(e.content->'grammar','[]'::jsonb)),
  jsonb_array_length(coalesce(e.content->'reading'->'questions','[]'::jsonb)),
  jsonb_array_length(coalesce(e.content->'writingThemes','[]'::jsonb)),
  jsonb_array_length(coalesce(e.content->'speakingThemes','[]'::jsonb))
 from public.language_exams e order by e.language,e.level,e.version;
end;
$$;
create or replace function public.admin_get_language_exam_editor(p_exam_id uuid)
returns jsonb language plpgsql security definer set search_path=''
as $$
declare v_exam public.language_exams%rowtype; v_keys jsonb;
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
 select * into v_exam from public.language_exams where id=p_exam_id;
 if not found then raise exception 'Exam not found'; end if;
 select keys into v_keys from private.language_exam_answer_keys where exam_id=p_exam_id;
 return jsonb_build_object('id',v_exam.id,'language',v_exam.language,'level',v_exam.level,'version',v_exam.version,'title',v_exam.title,'status',v_exam.status,'content',v_exam.content,'keys',coalesce(v_keys,'{}'::jsonb));
end;
$$;
create or replace function public.admin_set_language_exam_status(p_exam_id uuid,p_status text)
returns jsonb language plpgsql security definer set search_path=''
as $$
begin
 if auth.uid() is null or not public.is_admin() then raise exception 'Administrator access required'; end if;
 if p_status not in ('draft','published','archived') then raise exception 'Invalid examination status'; end if;
 update public.language_exams set status=p_status,published_at=case when p_status='published' then coalesce(published_at,now()) else null end,updated_at=now() where id=p_exam_id;
 if not found then raise exception 'Exam not found'; end if;
 return jsonb_build_object('id',p_exam_id,'status',p_status);
end;
$$;
revoke all on function public.admin_list_language_exams() from public,anon;
revoke all on function public.admin_get_language_exam_editor(uuid) from public,anon;
revoke all on function public.admin_set_language_exam_status(uuid,text) from public,anon;
grant execute on function public.admin_list_language_exams() to authenticated;
grant execute on function public.admin_get_language_exam_editor(uuid) to authenticated;
grant execute on function public.admin_set_language_exam_status(uuid,text) to authenticated;