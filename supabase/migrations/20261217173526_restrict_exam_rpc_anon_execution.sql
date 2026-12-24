revoke execute on function public.can_access_language_exam(text) from anon,public;
revoke execute on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) from anon,public;
revoke execute on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) from anon,public;
revoke execute on function public.teacher_assess_language_exam(uuid,numeric,numeric,text,text,jsonb) from anon,public;
grant execute on function public.can_access_language_exam(text) to authenticated;
grant execute on function public.submit_language_exam(uuid,jsonb,integer,text,integer,text,text) to authenticated;
grant execute on function public.admin_upsert_language_exam(text,text,text,text,jsonb,jsonb,boolean) to authenticated;
grant execute on function public.teacher_assess_language_exam(uuid,numeric,numeric,text,text,jsonb) to authenticated;