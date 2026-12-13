-- Local Supabase only. All fixtures and simulated clock changes roll back.
begin;
insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','race-a@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','race-b@example.invalid');
insert into public.profiles(id,display_name) values
 ('11111111-1111-4111-8111-111111111111','Kiwi A'),
 ('22222222-2222-4222-8222-222222222222','Kiwi B');
do $$
declare
 a uuid:='11111111-1111-4111-8111-111111111111';
 b uuid:='22222222-2222-4222-8222-222222222222';
 u uuid; run jsonb; payload jsonb; receipt jsonb; board jsonb; code_id text;
begin
 assert not has_function_privilege('anon','public.municipal_race(text,jsonb)','execute');
 assert not has_table_privilege('authenticated','public.municipal_bests','insert');
 assert not has_table_privilege('authenticated','public.municipal_runs','select');
 assert has_function_privilege('anon','public.municipal_board(boolean)','execute');
 perform set_config('request.jwt.claim.sub',a::text,true);
 set local role authenticated;
 run:=public.municipal_race('start','{"typed":false}');
 payload:=jsonb_build_object('token',run->>'token');
 perform public.municipal_race('pulse',payload);
 perform public.municipal_race('stop',payload);
 begin
  perform public.municipal_race('pulse',payload);
  assert false,'Resumed stopped game';
 exception when raise_exception then assert sqlerrm='invalid_run';end;
 for attempt in 1..4 loop
  u:=case when attempt=2 then b else a end;
  perform set_config('request.jwt.claim.sub',u::text,true);
  run:=public.municipal_race('start',jsonb_build_object('typed',attempt=4));
  assert (select count(distinct value) from jsonb_array_elements_text(run->'queue'))=308;
  reset role;
  update public.municipal_runs set started=clock_timestamp()-case when attempt=1 then interval '6 minutes' else interval '4 minutes' end where player=u;
  set local role authenticated;
  for i in 0..307 loop
   code_id:=run->'queue'->>i;
   if attempt=4 then
    reset role;
    select accepted[1] into code_id from public.municipal_names where code=code_id;
    set local role authenticated;
   end if;
   payload:=jsonb_build_object('token',run->>'token','index',i,'answer',case when attempt=3 and i=0 then '' else code_id end);
   receipt:=public.municipal_race('answer',payload);
   if i in (0,307) then assert public.municipal_race('answer',payload)=receipt;end if;
  end loop;
  assert (receipt->>'hits')::int=case when attempt=3 then 307 else 308 end;
  assert (receipt->>'record')::boolean=(attempt<>3);
  assert (receipt->>'position')::int=case when attempt=3 then 2 else 1 end;
 end loop;
 board:=public.municipal_board(false);
 assert board->0->>'display_name'='Kiwi B' and board->1->>'is_you'='true';
 assert jsonb_array_length(public.municipal_board(true))=1;
 reset role;
end $$;
set local role anon;
do $$ begin
 assert jsonb_array_length(public.municipal_board(false))=2;
 assert not exists(select 1 from jsonb_array_elements(public.municipal_board(false)) x where x ? 'player' or x ? 'token');
end $$;
rollback;
