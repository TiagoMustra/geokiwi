begin;

create table public.daily_answers (
  user_id uuid not null references auth.users(id) on delete cascade,
  challenge_date date not null references public.daily_challenges(challenge_date),
  position smallint not null check (position between 1 and 5),
  feedback jsonb not null check (jsonb_typeof(feedback) = 'object'),
  primary key (user_id, challenge_date, position)
);

create table public.daily_results (
  user_id uuid not null,
  challenge_date date not null references public.daily_challenges(challenge_date),
  total_points bigint not null check (total_points >= 0),
  primary key (user_id, challenge_date),
  foreign key (user_id, challenge_date)
    references public.daily_completions(user_id, challenge_date) on delete cascade
);

alter table public.daily_answers enable row level security;
alter table public.daily_results enable row level security;
revoke all on public.daily_answers, public.daily_results from public, anon, authenticated, service_role;
grant select on public.daily_answers, public.daily_results to authenticated;
grant select, insert on public.daily_answers, public.daily_results to service_role;

create policy daily_answers_read_own on public.daily_answers for select to authenticated
  using (user_id = (select auth.uid()));
create policy daily_results_read_own on public.daily_results for select to authenticated
  using (user_id = (select auth.uid()));

create function public.daily_normalize_alias(p_text text)
returns text language sql immutable strict parallel safe set search_path = '' as $$
  select btrim(regexp_replace(
    regexp_replace(lower(normalize(p_text, NFKD)), U&'[\0300-\036f]', '', 'g'),
    '[^[:alnum:]]+', ' ', 'g'
  ));
$$;
revoke all on function public.daily_normalize_alias(text) from public, anon, authenticated;
grant execute on function public.daily_normalize_alias(text) to service_role;

-- Read model for the verified user. Examples are returned only after completion.
create function public.get_daily_state(p_user uuid, p_date date default null)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_today date := (statement_timestamp() at time zone 'UTC')::date;
  v_date date := coalesce(p_date,v_today);
  v_questions jsonb;
  v_answers jsonb;
  v_result bigint;
  v_examples jsonb;
  v_limit integer;
begin
  if p_user is null or v_date > v_today then return null; end if;
  select questions, (scoring_config->>'max_points')::integer
    into v_questions, v_limit from public.daily_challenges where challenge_date = v_date;
  if not found then return null; end if;
  select coalesce(jsonb_agg(feedback order by position),'[]'::jsonb)
    into v_answers from public.daily_answers where user_id = p_user and challenge_date = v_date;
  select total_points into v_result from public.daily_results where user_id = p_user and challenge_date = v_date;
  if found then
    select jsonb_agg(jsonb_build_object('position',q.position,
      'common', (select coalesce(jsonb_agg(e.item order by e.p desc,e.id),'[]'::jsonb)
        from (select jsonb_build_object('names',a->'names','estimated_percent',(a->>'p_est')::numeric*100) item,
                     (a->>'p_est')::numeric p, a->>'entity_id' id
              from jsonb_array_elements(s.answers->(q.question->>'id')) a
              order by p desc,id asc limit 5) e),
      'rare', (select coalesce(jsonb_agg(e.item order by e.p,e.id desc),'[]'::jsonb)
        from (select jsonb_build_object('names',a->'names','estimated_percent',(a->>'p_est')::numeric*100) item,
                     (a->>'p_est')::numeric p, a->>'entity_id' id
              from jsonb_array_elements(s.answers->(q.question->>'id')) a
              order by p asc,id desc limit 5) e)
    ) order by q.position) into v_examples
    from public.daily_challenge_secrets s
    cross join lateral jsonb_array_elements(v_questions) with ordinality q(question,position)
    where s.challenge_date = v_date;
  end if;
  return jsonb_build_object('date',v_date,'questions',v_questions,'answers',v_answers,
    'total',v_result,'max_per_answer',v_limit,'examples',v_examples,'closed',v_date < v_today);
end;
$$;
revoke all on function public.get_daily_state(uuid,date) from public, anon, authenticated;
grant execute on function public.get_daily_state(uuid,date) to service_role;

create function public.submit_answer(p_user uuid, p_date date, p_position integer, p_text text)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
  v_challenge public.daily_challenges%rowtype;
  v_candidates jsonb;
  v_answer jsonb;
  v_feedback jsonb;
  v_normal text;
  v_probability double precision;
  v_position integer;
  v_matches integer;
  v_points integer := 0;
  v_total bigint;
begin
  if p_user is null or p_date is null or p_position is null or p_position not between 1 and 5
     or (p_text is not null and (char_length(p_text) > 120 or btrim(p_text) = '')) then
    return jsonb_build_object('status','invalid_input');
  end if;
  -- Serialize requests for the same user/day, including retries from another tab.
  perform pg_advisory_xact_lock(hashtextextended(p_user::text || ':' || p_date::text,0));
  select feedback into v_feedback from public.daily_answers
    where user_id = p_user and challenge_date = p_date and position = p_position;
  if found then
    return jsonb_build_object('status','ok','feedback',v_feedback,'state',public.get_daily_state(p_user,p_date));
  end if;
  if p_date <> (clock_timestamp() at time zone 'UTC')::date then
    return jsonb_build_object('status','closed');
  end if;
  select * into v_challenge from public.daily_challenges where challenge_date = p_date for share;
  if not found then return jsonb_build_object('status','unavailable'); end if;

  select coalesce(max(position),0)+1 into v_position from public.daily_answers
    where user_id = p_user and challenge_date = p_date;
  if p_position <> v_position then return jsonb_build_object('status','out_of_order'); end if;
  select answers -> (v_challenge.questions -> (p_position - 1) ->> 'id') into strict v_candidates
    from public.daily_challenge_secrets where challenge_date = p_date;
  if jsonb_typeof(v_candidates) is distinct from 'array' then raise exception 'Invalid challenge snapshot'; end if;

  if p_text is not null then
    v_normal := public.daily_normalize_alias(p_text);
    if v_normal = '' then return jsonb_build_object('status','invalid_input'); end if;
    select count(*),(jsonb_agg(a) -> 0) into v_matches,v_answer
    from jsonb_array_elements(v_candidates) a
    where exists (select 1 from jsonb_array_elements_text(a->'aliases') alias
      where public.daily_normalize_alias(alias) = v_normal);
    if v_matches > 1 then return jsonb_build_object('status','ambiguous'); end if;
    if v_answer is not null then
      v_probability := (v_answer->>'p_est')::double precision;
      if v_challenge.scoring_config->>'method' = 'tiers' then
        select (tier->>'points')::integer into strict v_points
          from jsonb_array_elements(v_challenge.scoring_config->'tiers') tier
          where v_probability <= (tier->>'max_p')::double precision
          order by (tier->>'max_p')::double precision limit 1;
      else
        v_points := case when v_probability = 0 then (v_challenge.scoring_config->>'max_points')::integer
          else greatest(0, least((v_challenge.scoring_config->>'max_points')::integer,
            floor(-ln(v_probability) * (v_challenge.scoring_config->>'log_scale')::double precision + 0.5)))::integer end;
      end if;
    end if;
  end if;

  v_feedback := jsonb_build_object('position',p_position,'submitted',p_text,
    'correct',v_answer is not null,'skipped',p_text is null,'points',v_points,
    'estimated_percent',v_probability*100,
    'names',v_answer->'names','coordinates',v_answer->'coordinates');
  insert into public.daily_answers (user_id,challenge_date,position,feedback)
    values (p_user,p_date,p_position,v_feedback);
  if p_position = 5 then
    select sum((feedback->>'points')::integer) into strict v_total from public.daily_answers
      where user_id = p_user and challenge_date = p_date;
    insert into public.daily_completions (user_id,challenge_date)
      values (p_user,p_date) on conflict (user_id,challenge_date) do nothing;
    insert into public.daily_results (user_id,challenge_date,total_points)
      values (p_user,p_date,v_total);
  end if;
  return jsonb_build_object('status','ok','feedback',v_feedback,'state',public.get_daily_state(p_user,p_date));
end;
$$;
revoke all on function public.submit_answer(uuid,date,integer,text) from public, anon, authenticated;
grant execute on function public.submit_answer(uuid,date,integer,text) to service_role;

commit;
