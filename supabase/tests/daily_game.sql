\set ON_ERROR_STOP on
begin;
select set_config('test.today', ((now() at time zone 'UTC')::date)::text, true);
insert into auth.users (id,email) values
 ('76544444-4444-4444-8444-444444444444','daily-first@example.invalid'),
 ('76555555-5555-4555-8555-555555555555','daily-second@example.invalid');

set local role service_role;
insert into public.daily_challenges(challenge_date,questions,scoring_config,source_versions)
select current_setting('test.today')::date + shift,
 '[{"id":"a","difficulty":"easy"},{"id":"b","difficulty":"medium"},{"id":"c","difficulty":"medium"},{"id":"d","difficulty":"medium"},{"id":"e","difficulty":"hard"}]',
 '{"method":"tiers","max_points":100,"tiers":[{"max_p":0.001,"points":100},{"max_p":0.005,"points":85},{"max_p":0.02,"points":60},{"max_p":0.05,"points":30},{"max_p":1,"points":10}]}',
 '{"local_test":true}'
from generate_series(0,1) shift;
with pairs as (
 select key,jsonb_build_array(
   jsonb_build_object('entity_id','1','names','{"pt":"São Tomé","en":"Sao Tome"}'::jsonb,
     'aliases','["São Tomé","Ambiguous"]'::jsonb,'coordinates','[6.73,0.34]'::jsonb,'p_est',p),
   jsonb_build_object('entity_id','2','names','{"pt":"Outro","en":"Other"}'::jsonb,
     'aliases','["Outro","Ambiguous"]'::jsonb,'coordinates',null,'p_est',1-p)
 ) options
 from (values ('a',0.08),('b',0.05),('c',0.02),('d',0.005),('e',0.001)) scores(key,p)
)
insert into public.daily_challenge_secrets(challenge_date,answers)
select current_setting('test.today')::date + shift,(select jsonb_object_agg(key,options) from pairs)
from generate_series(0,1) shift;
set constraints all immediate;
update public.daily_challenges set source_versions='{"local_test":true,"replacement":true}'
where challenge_date = current_setting('test.today')::date+1;
update public.daily_challenge_secrets set answers=answers
where challenge_date = current_setting('test.today')::date+1;

do $$
declare
  player uuid := '76544444-4444-4444-8444-444444444444';
  other uuid := '76555555-5555-4555-8555-555555555555';
  today date := current_setting('test.today')::date;
  reply jsonb;
  state jsonb;
  expected int[] := array[10,30,60,85,100];
begin
  begin
    update public.daily_challenges set source_versions='{}' where challenge_date=today;
    raise exception 'Released public challenge was editable';
  exception when check_violation then null;
  end;
  begin
    update public.daily_challenge_secrets set answers='{}' where challenge_date=today;
    raise exception 'Released secrets were editable';
  exception when check_violation then null;
  end;
  if public.submit_answer(player,today,2,'Sao Tome')->>'status' <> 'out_of_order'
     or public.submit_answer(player,today,1,'Ambiguous')->>'status' <> 'ambiguous'
     or public.submit_answer(player,today+1,1,'Sao Tome')->>'status' <> 'closed' then
    raise exception 'Unexpected input/release protocol';
  end if;
  for position in 1..5 loop
    reply := public.submit_answer(player,today,position,'SÃO-TOMÉ');
    if reply->>'status' is distinct from 'ok' or (reply #>> '{feedback,points}')::int is distinct from expected[position]
       or reply #> '{feedback,coordinates}' is distinct from '[6.73,0.34]'::jsonb
       or jsonb_array_length(reply #> '{state,answers}') is distinct from position then
      raise exception 'Tier, normalization or resume failed at %: %',position,reply;
    end if;
    if position < 5 and (reply #> '{state,examples}' is distinct from 'null'::jsonb or
        exists (select 1 from public.daily_completions where user_id=player and challenge_date=today)) then
      raise exception 'Examples or completion appeared before the fifth answer';
    end if;
  end loop;
  state := public.get_daily_state(player,today);
  if (state->>'total')::int is distinct from 285 or jsonb_array_length(state->'examples') is distinct from 5
     or not exists (select 1 from public.daily_completions where user_id=player and challenge_date=today) then
    raise exception 'Result, examples or completion failed: %',state;
  end if;
  if public.submit_answer(player,today,5,null)->'feedback' is distinct from state->'answers'->4 then
    raise exception 'Retry did not return the stored answer';
  end if;
  reply := public.submit_answer(other,today,1,null);
  if reply #> '{feedback,skipped}' is distinct from 'true'::jsonb
      or (reply #>> '{feedback,points}')::int is distinct from 0
      or reply #> '{state,examples}' is distinct from 'null'::jsonb then
    raise exception 'Skip or isolation failed';
  end if;
end $$;

reset role;
set local role anon;
do $$
begin
  if (select count(*) from public.daily_challenges where challenge_date >= current_setting('test.today')::date) <> 1
     or has_table_privilege(current_user,'public.daily_challenge_secrets','SELECT')
     or has_function_privilege(current_user,'public.submit_answer(uuid,date,integer,text)','EXECUTE') then
    raise exception 'Anonymous grants expose future challenges or answer secrets';
  end if;
end $$;

reset role;
select set_config('request.jwt.claim.sub','76555555-5555-4555-8555-555555555555',true);
set local role authenticated;
do $$
begin
  if (select count(*) from public.daily_answers where challenge_date=current_setting('test.today')::date) <> 1
     or exists (select 1 from public.daily_results where challenge_date=current_setting('test.today')::date)
     or has_table_privilege(current_user,'public.daily_answers','INSERT')
     or has_table_privilege(current_user,'public.daily_results','INSERT')
     or has_table_privilege(current_user,'public.daily_challenge_secrets','SELECT')
     or has_function_privilege(current_user,'public.get_daily_state(uuid,date)','EXECUTE') then
    raise exception 'Authenticated RLS isolation failed';
  end if;
end $$;
reset role;
set local role service_role;
insert into public.daily_entities(id,kind,names,provenance,checked_at) values
 ('daily-qa-entity','country','{"en":"Sample"}','{}',now());
insert into public.daily_filters(id,theme_id,family,answer_kind,definition)
values ('daily-qa-filter','test','test','country','{"type":"landlocked","value":true}');
insert into public.daily_entity_filters(entity_id,filter_id,matches,evidence,checked_at)
values ('daily-qa-entity','daily-qa-filter',true,
 '{"definition":{"type":"landlocked","value":true}}',now());
do $$
begin
  begin
    perform public.review_daily_filter('daily-qa-filter','activate');
    raise exception 'Filter with uncovered association activated';
  exception when raise_exception then
    if sqlerrm not like 'Filter % missing scores or approvals' then raise; end if;
  end;
  perform public.review_daily_filter('daily-qa-filter','stage',
    '[{"entity_id":"daily-qa-entity","association":0.42,"evidence":{"source":"test"}}]');
  perform public.review_daily_filter('daily-qa-filter','approve');
  perform public.review_daily_filter('daily-qa-filter','activate');
  if not exists (select 1 from public.daily_entity_filters
    where filter_id='daily-qa-filter' and association_method='llm_reviewed' and reviewed_at is not null)
     or not exists (select 1 from public.daily_filters where id='daily-qa-filter' and enabled) then
    raise exception 'Filter review or activation was not stored';
  end if;
  perform public.review_daily_filter('daily-qa-filter','deactivate');
  if exists (select 1 from public.daily_filters where id='daily-qa-filter' and enabled) then
    raise exception 'Deactivation was not stored';
  end if;
end $$;
rollback;
