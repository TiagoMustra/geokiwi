begin;
drop function public.municipal_race(text,jsonb);
drop function public.municipal_board(boolean);
drop table public.municipal_bests, public.municipal_runs, public.municipal_names;
commit;
