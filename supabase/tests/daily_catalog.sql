-- Local-only fixtures. Execute with psql -v ON_ERROR_STOP=1; everything rolls back.
begin;
insert into public.daily_entities(id,kind,legacy_catalog,legacy_id,names,provenance,checked_at)
values ('qa-entity','country','qa','qa', '{"en":"Test"}', '{}', now());
insert into public.daily_filters(id,theme_id,family,answer_kind,definition)
values ('qa-filter','qa','name','country','{"test":1}');

-- Malformed attributes, fame, aliases and duplicate legacy identity are rejected.
do $$
declare statement text;
begin
  foreach statement in array array[
    'update public.daily_entities set names = ''[]'' where id = ''qa-entity''',
    'update public.daily_entities set kind = ''unknown'' where id = ''qa-entity''',
    'update public.daily_entities set wikidata_qid = ''not-a-qid'' where id = ''qa-entity''',
    'update public.daily_entities set fame = 0, model_version = ''v1'' where id = ''qa-entity''',
    'update public.daily_entities set fame = ''NaN'', model_version = ''v1'' where id = ''qa-entity''',
    'update public.daily_entities set fame = 1 where id = ''qa-entity''',
    'update public.daily_entities set legacy_id = null where id = ''qa-entity'''
  ] loop
    begin
      execute statement;
      raise exception 'CHECK incorrectly accepted: %', statement;
    exception when check_violation then null;
    end;
  end loop;
  begin
    insert into public.daily_entity_filters(entity_id,filter_id,matches,evidence,checked_at)
    values ('missing-entity','qa-filter',true,'{}',now());
    raise exception 'Missing FK accepted';
  exception when foreign_key_violation then null;
  end;
end;
$$;

set local role service_role;
insert into public.daily_entity_filters(entity_id,filter_id,matches,evidence,checked_at,association,association_method)
values ('qa-entity','qa-filter',true,'{}',now(),0.5,'objective');
update public.daily_entity_filters set association_method='llm_draft';
do $$
declare statement text;
begin
  foreach statement in array array[
    'update public.daily_entity_filters set association_method = ''manual'' where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set association_method = ''llm_reviewed'' where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set association = 1.1 where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set matches = false where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set override = ''{"value":true}'' where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set override = ''{"value":"true","reason":"test"}'' where entity_id = ''qa-entity''',
    'update public.daily_entity_filters set override = ''{"value":true,"reason":"   "}'' where entity_id = ''qa-entity'''
  ] loop
    begin
      execute statement;
      raise exception 'CHECK incorrectly accepted: %', statement;
    exception when check_violation then null;
    end;
  end loop;
end;
$$;
update public.daily_entity_filters set association_method='manual', reviewed_at=now(), override='{"value":false,"reason":"QA correction"}';
update public.daily_entity_filters set association_method='llm_reviewed';
update public.daily_entity_filters set association_method='objective', reviewed_at=null;

-- Disabled drafts can change; activating freezes their semantic fields permanently.
update public.daily_filters set definition='{"test":2}' where id='qa-filter';
update public.daily_filters set enabled=true where id='qa-filter';
do $$ begin
  if (select frozen_at is null from public.daily_filters where id='qa-filter') then raise exception 'Activation was not recorded'; end if;
  begin
    update public.daily_filters set definition='{"test":3}' where id='qa-filter';
    raise exception 'Enabled filter was editable';
  exception when check_violation then null; end;
end; $$;
update public.daily_filters set enabled=false where id='qa-filter';
do $$ begin
  begin
    update public.daily_filters set definition='{"test":3}' where id='qa-filter';
    raise exception 'Disabling thawed a previously activated filter';
  exception when check_violation then null; end;
end; $$;

set local role anon;
do $$ begin
  if (select count(*) from public.daily_entities where id='qa-entity')<>1 then raise exception 'anon cannot read entities'; end if;
  if (select count(*) from public.daily_filters where id='qa-filter')<>1 then raise exception 'anon cannot read filters'; end if;
  begin
    perform * from public.daily_entity_filters;
    raise exception 'anon can read private matches';
  exception when insufficient_privilege then null; end;
  begin
    update public.daily_filters set enabled=true;
    raise exception 'anon can write filters';
  exception when insufficient_privilege then null; end;
end; $$;

set local role authenticated;
do $$ begin
  if (select count(*) from public.daily_entities where id='qa-entity')<>1 then raise exception 'authenticated cannot read entities'; end if;
  if (select count(*) from public.daily_filters where id='qa-filter')<>1 then raise exception 'authenticated cannot read filters'; end if;
  begin
    perform * from public.daily_entity_filters;
    raise exception 'authenticated can read private matches';
  exception when insufficient_privilege then null; end;
  begin
    update public.daily_entities set kind='city' where id='qa-entity';
    raise exception 'authenticated can write entities';
  exception when insufficient_privilege then null; end;
end; $$;
rollback;
select 'PASS: daily catalog RLS, CHECKs, FKs, overrides and permanent filter freezing' as result;
