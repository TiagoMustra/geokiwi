begin;

create table public.daily_challenges (
  challenge_date date primary key,
  questions jsonb not null,
  scoring_config jsonb not null,
  source_versions jsonb not null,
  constraint daily_challenges_five_questions check (
    case when jsonb_typeof(questions) = 'array'
      then jsonb_array_length(questions) = 5
        and jsonb_array_length(jsonb_path_query_array(questions, '$[*] ? (@.difficulty == "easy")')) = 1
        and jsonb_array_length(jsonb_path_query_array(questions, '$[*] ? (@.difficulty == "medium")')) = 3
        and jsonb_array_length(jsonb_path_query_array(questions, '$[*] ? (@.difficulty == "hard")')) = 1
      else false end
  ),
  constraint daily_challenges_config_object check (jsonb_typeof(scoring_config) = 'object'),
  constraint daily_challenges_sources check (
    jsonb_typeof(source_versions) = 'object'
    and not (source_versions @> '{"fixture":true}'::jsonb)
  )
);

create table public.daily_challenge_secrets (
  challenge_date date primary key references public.daily_challenges(challenge_date),
  answers jsonb not null,
  constraint daily_challenge_secrets_answers_object check (jsonb_typeof(answers) = 'object')
);

-- Publishing requires both rows in one transaction. An incomplete day cannot commit.
alter table public.daily_challenges
  add constraint daily_challenges_have_secrets
  foreign key (challenge_date) references public.daily_challenge_secrets(challenge_date)
  deferrable initially deferred;

alter table public.daily_challenges enable row level security;
alter table public.daily_challenge_secrets enable row level security;

revoke all on public.daily_challenges, public.daily_challenge_secrets
  from public, anon, authenticated, service_role;
grant select on public.daily_challenges to anon, authenticated;
grant select, insert on public.daily_challenges, public.daily_challenge_secrets to service_role;
grant update (questions, scoring_config, source_versions) on public.daily_challenges to service_role;
grant update (answers) on public.daily_challenge_secrets to service_role;

create function public.daily_guard_future_update()
returns trigger language plpgsql set search_path = '' as $$
begin
  if old.challenge_date <= (clock_timestamp() at time zone 'UTC')::date
     or new.challenge_date is distinct from old.challenge_date then
    raise exception 'Only an unreleased challenge can be replaced' using errcode = '23514';
  end if;
  return new;
end;
$$;
revoke all on function public.daily_guard_future_update() from public, anon, authenticated;
create trigger daily_challenges_future_update before update on public.daily_challenges
  for each row execute function public.daily_guard_future_update();
create trigger daily_secrets_future_update before update on public.daily_challenge_secrets
  for each row execute function public.daily_guard_future_update();

create policy daily_challenges_read_released on public.daily_challenges
  for select to anon, authenticated
  using (challenge_date <= (now() at time zone 'UTC')::date);

-- Operator-only action. The filter has one review decision for its full valid set.
create function public.review_daily_filter(p_filter text, p_action text, p_drafts jsonb default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_enabled boolean;
  v_definition jsonb;
  v_total integer;
  v_missing integer;
  v_changed integer := 0;
begin
  if p_action is null or p_action not in ('stage','approve','activate','deactivate') then
    raise exception 'Unknown filter action';
  end if;
  select enabled, definition into strict v_enabled, v_definition
    from public.daily_filters where id = p_filter for update;
  perform 1 from public.daily_entity_filters where filter_id = p_filter order by entity_id for update;
  if p_action = 'deactivate' then
    update public.daily_filters set enabled = false where id = p_filter;
    return jsonb_build_object('filter_id',p_filter,'enabled',false);
  end if;

  if p_action = 'stage' then
    if v_enabled then raise exception 'Deactivate the filter before staging drafts'; end if;
    if p_drafts is null or jsonb_typeof(p_drafts) <> 'array' then
      raise exception 'Expected draft rows';
    end if;
    if exists (
      select 1 from jsonb_to_recordset(p_drafts) as d(entity_id text, association numeric, evidence jsonb)
      left join public.daily_entity_filters m on m.filter_id = p_filter and m.entity_id = d.entity_id
      where m.entity_id is null or not m.matches or m.override->>'value' = 'false'
        or m.evidence->'definition' is distinct from v_definition
        or d.association is null or not (d.association between 0 and 1)
        or jsonb_typeof(d.evidence) is distinct from 'object'
    ) or (select count(*) <> count(distinct item->>'entity_id') from jsonb_array_elements(p_drafts) item) then
      raise exception 'Drafts do not match the current filter';
    end if;
    update public.daily_entity_filters m set association = d.association,
      association_method = 'llm_draft', reviewed_at = null,
      evidence = m.evidence || jsonb_build_object('association',d.evidence)
    from jsonb_to_recordset(p_drafts) as d(entity_id text, association numeric, evidence jsonb)
    where m.filter_id = p_filter and m.entity_id = d.entity_id
      and (m.association_method is null or m.association_method = 'llm_draft');
    get diagnostics v_changed = row_count;
    return jsonb_build_object('filter_id',p_filter,'staged',v_changed);
  end if;

  select count(*), count(*) filter (where not m.matches or m.association is null or
    m.evidence->'definition' is distinct from v_definition or
    (m.association_method is distinct from 'objective'
      and not coalesce(m.association_method in ('manual','llm_reviewed') and m.reviewed_at is not null,false)
      and not coalesce(p_action = 'approve' and m.association_method = 'llm_draft',false)))
  into v_total, v_missing
  from public.daily_entity_filters m
  where m.filter_id = p_filter and coalesce((m.override->>'value')::boolean,m.matches);
  if v_total = 0 or v_missing > 0 then
    raise exception 'Filter % has % valid responses and % missing scores or approvals', p_filter, v_total, v_missing;
  end if;
  if p_action = 'approve' then
    update public.daily_entity_filters set association_method = 'llm_reviewed', reviewed_at = now()
    where filter_id = p_filter and matches and override->>'value' is distinct from 'false'
      and association_method = 'llm_draft';
    get diagnostics v_changed = row_count;
  else
    update public.daily_filters set enabled = true where id = p_filter;
    v_enabled := true;
  end if;
  return jsonb_build_object('filter_id',p_filter,'valid',v_total,'reviewed',v_changed,'enabled',v_enabled);
end;
$$;
revoke all on function public.review_daily_filter(text,text,jsonb) from public, anon, authenticated;
grant execute on function public.review_daily_filter(text,text,jsonb) to service_role;

commit;
