begin;
create or replace function public.municipal_board(p_typed boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  with standings as (
    select row_number() over(order by b.hits desc,b.elapsed_ms,b.achieved,b.player) as position,
      p.display_name,b.frame,b.hits,b.elapsed_ms,coalesce(b.player=auth.uid(),false) as is_you
    from public.municipal_bests b join public.profiles p on b.player=p.id where b.typed=p_typed
  )
  select coalesce(jsonb_agg(to_jsonb(s) order by position),'[]'::jsonb)
  from standings s where position<=100 or is_you
$$;
revoke all on function public.municipal_board(boolean) from public;
grant execute on function public.municipal_board(boolean) to anon,authenticated;
alter table public.profiles drop column board_photo, drop column board_outfit;
commit;
