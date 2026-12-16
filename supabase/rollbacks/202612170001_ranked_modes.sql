-- Manual only. Disable extra rankings and archive scores before removal.
begin;
drop function public.ranked_race(text,jsonb);
drop function public.ranked_board(int,boolean);
drop table public.ranked_runs;
drop table public.ranked_bests;
drop table public.ranked_targets;
commit;
