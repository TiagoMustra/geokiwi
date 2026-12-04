-- Proposal for review. The board only includes accounts that opt in.
-- Public fields: display name, rank and verified points.
begin;

create schema daily_private;
revoke all on schema daily_private from public;
grant usage on schema daily_private to anon, authenticated;

-- This schema is outside the Data API. The public wrapper only calls this
-- fixed aggregate, which reads the viewer's identity from auth.uid().
create function daily_private.get_daily_leaderboard(p_period text)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with today as (
    select (now() at time zone 'UTC')::date as utc_date, auth.uid() as viewer
  ), period as (
    select case p_period
      when 'today' then utc_date
      when 'week' then utc_date - (extract(isodow from utc_date)::integer - 1)
    end as starts_on, utc_date as ends_on, viewer
    from today
    where p_period in ('today', 'week')
  ), scores as (
    select account.id, profile.display_name, sum(result.total_points)::bigint as points
    from period
    join public.daily_results as result on result.challenge_date between period.starts_on and period.ends_on
    join auth.users as account on account.id = result.user_id
    join public.profiles as profile on profile.id = account.id
    where account.is_anonymous is false
      -- This metadata is a user's own display preference. Scores always come from daily_results.
      and account.raw_user_meta_data -> 'daily_leaderboard_opt_in' = 'true'::jsonb
      and nullif(btrim(profile.display_name), '') is not null
    group by account.id, profile.display_name
  ), ranked as (
    select id, display_name, points,
      rank() over (order by points desc) as position,
      row_number() over (order by points desc, lower(display_name), id) as list_order
    from scores
  )
  select jsonb_build_object(
    'opted_in', exists (
      select 1
      from auth.users as account
      where account.id = period.viewer and account.is_anonymous is false
        and account.raw_user_meta_data -> 'daily_leaderboard_opt_in' = 'true'::jsonb
    ),
    'rows', coalesce((
      select jsonb_agg(jsonb_build_object(
        'position', ranked.position,
        'display_name', ranked.display_name,
        'points', ranked.points,
        'is_you', coalesce(ranked.id = period.viewer, false)
      ) order by ranked.list_order)
      from ranked
      where ranked.list_order <= 20 or ranked.id = period.viewer
    ), '[]'::jsonb)
  )
  from period;
$$;

revoke all on function daily_private.get_daily_leaderboard(text) from public, anon, authenticated;
grant execute on function daily_private.get_daily_leaderboard(text) to anon, authenticated;

create function public.get_daily_leaderboard(p_period text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select daily_private.get_daily_leaderboard(p_period);
$$;

revoke all on function public.get_daily_leaderboard(text) from public, anon, authenticated;
grant execute on function public.get_daily_leaderboard(text) to anon, authenticated;

commit;
