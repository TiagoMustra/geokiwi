begin;
insert into auth.users(id,email) values
 ('11111111-1111-4111-8111-111111111111','idea-a@example.invalid'),
 ('22222222-2222-4222-8222-222222222222','idea-b@example.invalid');
set local role authenticated;
do $$
begin
  assert not has_function_privilege('anon','public.submit_cosmetic_idea(text)','execute');
  assert not has_table_privilege('authenticated','public.cosmetic_ideas','select');
  assert not has_table_privilege('authenticated','public.cosmetic_ideas','insert');
  perform set_config('request.jwt.claim.sub','11111111-1111-4111-8111-111111111111',true);
  begin
    perform public.submit_cosmetic_idea('   ');
    raise exception 'Blank idea accepted';
  exception when check_violation then null; end;
  begin
    perform public.submit_cosmetic_idea(repeat('a',401));
    raise exception 'Oversize idea accepted';
  exception when check_violation then null; end;
  assert public.submit_cosmetic_idea('A') = 2;
  assert public.submit_cosmetic_idea('B') = 1;
  assert public.submit_cosmetic_idea('C') = 0;
  assert public.submit_cosmetic_idea('D') = -1;
  perform set_config('request.jwt.claim.sub','22222222-2222-4222-8222-222222222222',true);
  assert public.submit_cosmetic_idea('E') = 2;
end;
$$;
rollback;
