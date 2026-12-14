begin;
create table public.cosmetic_ideas (
  id bigint generated always as identity primary key,
  player uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  day_utc date not null default (now() at time zone 'UTC')::date,
  slot smallint not null check (slot between 1 and 3),
  idea text not null check (char_length(idea) <= 400 and idea ~ '[^[:space:]]'),
  status text not null default 'new' check (status in ('new','selected','done','archived')),
  unique (player, day_utc, slot)
);
alter table public.cosmetic_ideas enable row level security;
revoke all on public.cosmetic_ideas from public, anon, authenticated;

create function public.submit_cosmetic_idea(p_idea text) returns integer
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise insufficient_privilege; end if;
  for n in 1..3 loop
    insert into public.cosmetic_ideas (player, slot, idea)
    values (auth.uid(), n, btrim(p_idea))
    on conflict (player, day_utc, slot) do nothing;
    if found then return 3 - n; end if;
  end loop;
  return -1;
end;
$$;
revoke all on function public.submit_cosmetic_idea(text) from public, anon;
grant execute on function public.submit_cosmetic_idea(text) to authenticated;
commit;
