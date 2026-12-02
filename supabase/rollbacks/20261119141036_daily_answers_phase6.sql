begin;
drop function public.submit_answer(uuid,date,integer,text);
drop function public.get_daily_state(uuid,date);
drop function public.daily_normalize_alias(text);
drop table public.daily_results;
drop table public.daily_answers;
commit;
