begin;
drop function public.review_daily_filter(text,text,jsonb);
alter table public.daily_challenges drop constraint daily_challenges_have_secrets;
drop table public.daily_challenge_secrets;
drop table public.daily_challenges;
drop function public.daily_guard_future_update();
commit;
