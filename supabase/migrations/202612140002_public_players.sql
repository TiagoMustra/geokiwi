-- Proposta para revisão. Não expõe o bucket privado nem as partidas guardadas.
begin;
alter table public.profiles
  add column board_photo text check (board_photo is null or (
    octet_length(board_photo) <= 8192 and board_photo ~ '^data:image/webp;base64,UklGR[A-Za-z0-9+/]+=*$')),
  add column board_outfit jsonb check (board_outfit is null or (
    jsonb_typeof(board_outfit)='object' and octet_length(board_outfit::text)<=160));
grant update(board_photo,board_outfit) on public.profiles to authenticated;

create or replace function public.municipal_board(p_typed boolean) returns jsonb
language sql stable security definer set search_path = '' as $$
  with scores as (
    select b.*, row_number() over(partition by b.typed order by b.hits desc,b.elapsed_ms,b.achieved,b.player) as position
    from public.municipal_bests b
  ), standings as (
    select b.position,p.display_name,coalesce(p.board_outfit->>'frame',b.frame) as frame,
      p.board_outfit->>'hat' as hat,p.board_outfit->>'scarf' as scarf,
      case when p.avatar_path is not null then p.board_photo end as photo,
      b.hits,b.elapsed_ms,coalesce(b.player=auth.uid(),false) as is_you,
      case when o.player is not null then jsonb_build_object(
        'position',o.position,'hits',o.hits,'elapsed_ms',o.elapsed_ms) end as other_result
    from scores b join public.profiles p on b.player=p.id
    left join scores o on o.player=b.player and o.typed<>b.typed
    where b.typed=p_typed and (b.position<=100 or b.player=auth.uid())
  )
  select coalesce(jsonb_agg(to_jsonb(s) order by position),'[]'::jsonb) from standings s
$$;
revoke all on function public.municipal_board(boolean) from public;
grant execute on function public.municipal_board(boolean) to anon,authenticated;
commit;
