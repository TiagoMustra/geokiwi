-- Sem fronteiras (13) usa os mesmos 197 países e uma classificação independente.
-- A chave (player,mode) mantém os recordes anteriores. Nenhum dado é removido.
begin;
alter table public.ranked_runs
  drop constraint ranked_runs_mode_check,
  add constraint ranked_runs_mode_check check (mode in (1,2,3,4,7,12,13));
alter table public.ranked_bests
  drop constraint ranked_bests_mode_check,
  add constraint ranked_bests_mode_check check (mode in (1,2,3,4,7,12,13));

create or replace function public.ranked_board(p_mode int, p_self boolean default false) returns jsonb
language sql stable security definer set search_path = '' as $$
  with scores as (
    select b.*, row_number() over(partition by b.mode order by b.hits desc,b.elapsed_ms,b.achieved,b.player) as position
    from public.ranked_bests b
  ), standings as (
    select b.mode,b.position,p.display_name,coalesce(p.board_outfit->>'frame',b.frame) as frame,
      p.board_outfit->>'hat' as hat,p.board_outfit->>'scarf' as scarf,
      case when not p_self and p.avatar_path is not null then p.board_photo end as photo,
      b.hits,b.elapsed_ms,coalesce(b.player=auth.uid(),false) as is_you,
      case when o.player is not null then jsonb_build_object(
        'position',o.position,'hits',o.hits,'elapsed_ms',o.elapsed_ms) end as other_result,
      case when b.mode in (1,2,13) then (
        select jsonb_object_agg(c.mode,jsonb_build_object(
          'position',c.position,'hits',c.hits,'elapsed_ms',c.elapsed_ms))
        from scores c where c.player=b.player and c.mode in (1,2,13)
      ) end as country_results
    from scores b join public.profiles p on b.player=p.id
    left join scores o on o.player=b.player and o.mode=case b.mode when 1 then 2 when 2 then 1 when 3 then 4 when 4 then 3 when 7 then 12 when 12 then 7 end
    where (p_self and b.player=auth.uid()) or (not p_self and b.mode=p_mode and (b.position<=100 or b.player=auth.uid()))
  )
  select coalesce(jsonb_agg(to_jsonb(s) order by position),'[]'::jsonb) from standings s
$$;
revoke all on function public.ranked_board(int,boolean) from public;
grant execute on function public.ranked_board(int,boolean) to anon,authenticated;

create or replace function public.ranked_race(p_action text, p_data jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  uid uuid := auth.uid();
  r public.ranked_runs;
  prev public.ranked_bests;
  t timestamptz;
  n int;
  m int := (p_data->>'mode')::int;
  family_id int := case when m in (1,2,13) then 1 when m in (3,4) then 3 else 7 end;
  reply text;
  ok boolean;
  elapsed int;
  better boolean;
  result jsonb;
begin
  if uid is null or not exists(select 1 from public.profiles where id=uid) then raise exception 'profile_required'; end if;
  if m is null or m not in (1,2,3,4,7,12,13) then raise exception 'invalid_mode'; end if;
  if p_action='start' then
    insert into public.ranked_runs(player,mode,queue,started,seen)
      values(uid,m,array(select code from public.ranked_targets where family=family_id order by random()),clock_timestamp(),clock_timestamp())
      on conflict (player) do update set token=excluded.token,mode=excluded.mode,queue=excluded.queue,
        replies='{}',hits=0,started=excluded.started,seen=excluded.seen,receipt=null
      returning * into r;
    return jsonb_build_object('token',r.token,'queue',r.queue);
  end if;
  select * into r from public.ranked_runs where player=uid and mode=m and token=(p_data->>'token')::uuid for update;
  if not found then raise exception 'invalid_run'; end if;
  t:=clock_timestamp();
  if r.receipt is not null then return r.receipt; end if;
  if p_action='stop' then
    delete from public.ranked_runs where player=uid;
    return '{}'::jsonb;
  end if;
  if t-r.seen>interval '45 seconds' or t-r.started>interval '3 hours' then raise exception 'expired_run'; end if;
  if p_action='pulse' then
    update public.ranked_runs set seen=t where player=uid;
    return '{}'::jsonb;
  end if;
  n:=(p_data->>'index')::int;
  reply:=p_data->>'answer';
  if p_action is distinct from 'answer' or n is null or n not between 0 and cardinality(r.queue)-1 or reply is null or length(reply)>200 then raise exception 'invalid_answer'; end if;
  if n<cardinality(r.replies) and reply=r.replies[n+1] then return '{}'::jsonb; end if;
  if n<>cardinality(r.replies) or t-r.started<n*interval '300 milliseconds' then raise exception 'invalid_order'; end if;
  if r.mode in (2,4,12) then
    select reply=any(accepted) into ok from public.ranked_targets where family=family_id and code=r.queue[n+1];
  else
    ok:=reply=r.queue[n+1];
  end if;
  r.hits:=r.hits+case when ok then 1 else 0 end;
  if n=cardinality(r.queue)-1 then
    elapsed:=floor(extract(epoch from (t-r.started))*1000);
    select * into prev from public.ranked_bests where player=uid and mode=r.mode;
    better:=prev.player is null or r.hits>prev.hits or (r.hits=prev.hits and elapsed<prev.elapsed_ms);
    if better then
      insert into public.ranked_bests values(uid,r.mode,r.hits,elapsed,left(coalesce(p_data->>'frame','plain'),24),t)
      on conflict(player,mode) do update set hits=excluded.hits,elapsed_ms=excluded.elapsed_ms,frame=excluded.frame,achieved=t;
    end if;
    result:=jsonb_build_object('hits',r.hits,'elapsed_ms',elapsed,'record',better,
      'gain',case when better and prev.hits=r.hits then prev.elapsed_ms-elapsed end,
      'position',(select entry->'position' from jsonb_array_elements(public.ranked_board(r.mode)) entry where (entry->>'is_you')::boolean));
  end if;
  update public.ranked_runs set replies=array_append(r.replies,reply),hits=r.hits,seen=t,receipt=result where player=uid;
  return coalesce(result,'{}'::jsonb);
end $$;
revoke all on function public.ranked_race(text,jsonb) from public,anon;
grant execute on function public.ranked_race(text,jsonb) to authenticated;
commit;
