-- Local only. Simulate elapsed time, then roll back every score.
begin;
do $$
declare
  player_id uuid := gen_random_uuid();
  m int;
  total int;
  run jsonb;
  payload jsonb;
  result jsonb;
  code_id text;
  reply text;
begin
  insert into auth.users(id) values(player_id);
  insert into public.profiles(id,display_name) values(player_id,'Rank test');
  assert not has_table_privilege('authenticated','public.ranked_bests','insert');
  assert not has_function_privilege('anon','public.ranked_race(text,jsonb)','execute');
  assert has_function_privilege('anon','public.ranked_board(int,boolean)','execute');
  perform set_config('request.jwt.claim.sub',player_id::text,true);
  foreach m in array array[1,2,3,4,7,12,13] loop
    total := case when m in (7,12) then 50 else 197 end;
    set local role authenticated;
    run := public.ranked_race('start',jsonb_build_object('mode',m));
    assert jsonb_array_length(run->'queue')=total;
    payload := jsonb_build_object('token',run->>'token','mode',m);
    perform public.ranked_race('pulse',payload);
    reset role;
    update public.ranked_runs set started=clock_timestamp()-interval '2 minutes' where player=player_id;
    for i in 0..total-1 loop
      code_id := run->'queue'->>i;
      select case when m in (2,4,12) then accepted[1] else code end into strict reply
        from public.ranked_targets where family=case when m in (1,2,13) then 1 when m in (3,4) then 3 else 7 end and code=code_id;
      set local role authenticated;
      result := public.ranked_race('answer',payload||jsonb_build_object('index',i,'answer',reply));
      reset role;
    end loop;
    assert (result->>'hits')::int=total and (result->>'record')::boolean;
    assert result->>'position' is not null;
    assert public.ranked_board(m) @> '[{"is_you":true}]'::jsonb;
  end loop;
  assert jsonb_array_length(public.ranked_board(0,true))=7;
  -- Vary the three country results and read each from all three public boards.
  update public.ranked_bests set hits=case mode when 1 then 195 when 2 then 193 else 191 end
    where player=player_id and mode in (1,2,13);
  foreach m in array array[1,2,13] loop
    select entry into strict result from jsonb_array_elements(public.ranked_board(m)) entry
      where (entry->>'is_you')::boolean;
    assert (result#>>'{country_results,1,hits}')::int=195;
    assert (result#>>'{country_results,2,hits}')::int=193;
    assert (result#>>'{country_results,13,hits}')::int=191;
    assert result->'hits'=result->'country_results'->(m::text)->'hits';
    if m=13 then assert result->'other_result'='null'::jsonb; end if;
  end loop;
end $$;
rollback;
