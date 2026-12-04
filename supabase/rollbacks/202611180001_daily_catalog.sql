-- MANUAL ONLY. Destructive rollback of phase 1; export daily data first.
-- Never placed in migrations, never run by an importer or deployment script.
begin;
drop table public.daily_entity_filters;
drop table public.daily_filters;
drop function public.daily_freeze_filter();
drop table public.daily_entities;
commit;
