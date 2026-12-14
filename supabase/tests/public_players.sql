begin;
insert into auth.users(id,email) values ('33333333-3333-4333-8333-333333333333','profile@example.invalid');
insert into public.profiles(id,display_name) values ('33333333-3333-4333-8333-333333333333','ProfileTest');
insert into public.municipal_bests select id,t,case when t then 305 else 308 end,900000,'plain',now()
from public.profiles cross join (values(true),(false)) modes(t) where display_name='ProfileTest';
set local role authenticated;
select set_config('request.jwt.claim.sub','33333333-3333-4333-8333-333333333333',true);
update public.profiles set board_outfit='{"hat":"frog","frame":"rose","scarf":"bow"}',
avatar_path=id::text||'/avatar.webp',board_photo='data:image/webp;base64,UklGRg==' where id=auth.uid();
set local role anon;
select set_config('request.jwt.claim.sub','',true);
do $$
declare r jsonb;
begin
 select value into r from jsonb_array_elements(public.municipal_board(false)) where value->>'display_name'='ProfileTest';
 assert r is not null and r->>'hat'='frog' and r->>'frame'='rose' and r->>'scarf'='bow';
 assert r->>'photo'='data:image/webp;base64,UklGRg==' and r->'other_result'->>'hits'='305';
 assert r->>'hits'='308' and not (r ?| array['id','player','avatar_path','email','snapshot']);
 assert not has_table_privilege('anon','public.profiles','select');
end $$;
rollback;
