-- Daily phase 1: catalogues only. Existing account/game tables are untouched.
begin;

create table public.daily_entities (
  id text primary key,
  kind text not null check (kind in ('country','territory','city','monument','sea')),
  legacy_catalog text,
  legacy_id text,
  unique (legacy_catalog, legacy_id),
  check ((legacy_catalog is null) = (legacy_id is null)),
  wikidata_qid text unique check (wikidata_qid ~ '^Q[1-9][0-9]*$'),
  names jsonb not null check (jsonb_typeof(names) = 'object'),
  aliases jsonb not null default '{}'::jsonb check (jsonb_typeof(aliases) = 'object'),
  codes jsonb not null default '{}'::jsonb check (jsonb_typeof(codes) = 'object'),
  attributes jsonb not null default '{}'::jsonb check (jsonb_typeof(attributes) = 'object'),
  provenance jsonb not null check (jsonb_typeof(provenance) = 'object'),
  checked_at timestamptz not null,
  fame double precision check (fame > 0 and fame < 'Infinity'::double precision),
  fame_components jsonb not null default '{}'::jsonb check (jsonb_typeof(fame_components) = 'object'),
  model_version text,
  check ((fame is null and model_version is null) or
    (fame is not null and model_version is not null and btrim(model_version) <> ''))
);

create table public.daily_filters (
  id text primary key,
  theme_id text not null,
  family text not null,
  answer_kind text not null check (answer_kind in ('country','territory','city','monument','sea')),
  definition jsonb not null check (jsonb_typeof(definition) = 'object'),
  enabled boolean not null default false,
  -- Once activated, disabling a filter must not allow rewriting its meaning.
  frozen_at timestamptz
);

create function public.daily_freeze_filter()
returns trigger language plpgsql set search_path = '' as $$
begin
  if TG_OP = 'INSERT' then
    NEW.frozen_at := case when NEW.enabled then now() else null end;
  else
    if (OLD.enabled or OLD.frozen_at is not null) and
      (NEW.id, NEW.theme_id, NEW.family, NEW.answer_kind, NEW.definition)
      is distinct from
      (OLD.id, OLD.theme_id, OLD.family, OLD.answer_kind, OLD.definition) then
      raise exception 'Activated daily filter % is frozen; create a new ID', OLD.id
        using errcode = '23514';
    end if;
    NEW.frozen_at := coalesce(OLD.frozen_at,
      case when OLD.enabled or NEW.enabled then now() else null end);
  end if;
  return NEW;
end;
$$;
revoke all on function public.daily_freeze_filter() from public, anon, authenticated;
create trigger daily_filter_freeze
  before insert or update on public.daily_filters
  for each row execute function public.daily_freeze_filter();

create table public.daily_entity_filters (
  entity_id text not null references public.daily_entities(id),
  filter_id text not null references public.daily_filters(id),
  matches boolean not null,
  evidence jsonb not null check (jsonb_typeof(evidence) = 'object'),
  checked_at timestamptz not null,
  association numeric check (association between 0 and 1),
  association_method text check (
    association_method in ('objective','manual','llm_draft','llm_reviewed')
  ),
  reviewed_at timestamptz,
  override jsonb check (
    override is null or (
      jsonb_typeof(override) = 'object'
      and override ? 'value' and jsonb_typeof(override->'value') = 'boolean'
      and override ? 'reason' and jsonb_typeof(override->'reason') = 'string'
      and length(btrim(override->>'reason')) > 0
    )
  ),
  primary key (entity_id, filter_id),
  check (association_method not in ('manual','llm_reviewed') or reviewed_at is not null),
  check (association is null or (matches and association_method is not null))
);

create index daily_entity_filters_matches_idx
  on public.daily_entity_filters(filter_id, entity_id) where matches;

alter table public.daily_entities enable row level security;
alter table public.daily_filters enable row level security;
alter table public.daily_entity_filters enable row level security;

revoke all on public.daily_entities, public.daily_filters, public.daily_entity_filters
  from public, anon, authenticated, service_role;
grant select on public.daily_entities, public.daily_filters to anon, authenticated;
create policy daily_entities_read on public.daily_entities
  for select to anon, authenticated using (true);
create policy daily_filters_read on public.daily_filters
  for select to anon, authenticated using (true);
-- No SELECT grant or client policy on daily_entity_filters.
grant select, insert, update, delete on public.daily_entities, public.daily_entity_filters
  to service_role;
grant select, insert on public.daily_filters to service_role;
grant update (definition, theme_id, family, answer_kind, enabled)
  on public.daily_filters to service_role;

commit;
