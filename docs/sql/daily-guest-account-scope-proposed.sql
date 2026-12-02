begin;

-- The Daily uses guest accounts, while existing profile features require a permanent account.
create policy profiles_require_account on public.profiles
  as restrictive for all to authenticated
  using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false))
  with check (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));

create policy game_progress_require_account on public.game_progress
  as restrictive for select to authenticated
  using (not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));

create policy avatars_require_account on storage.objects
  as restrictive for all to authenticated
  using (bucket_id <> 'avatars' or not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false))
  with check (bucket_id <> 'avatars' or not coalesce((select (auth.jwt()->>'is_anonymous')::boolean), false));

-- The existing save RPC is SECURITY DEFINER and therefore needs its own check.
create or replace function public.save_game_progress(p_user_id uuid,p_snapshot jsonb,p_expected_revision bigint)
returns table(revision bigint)
language plpgsql security definer set search_path=''
as $$
begin
 if coalesce((auth.jwt()->>'is_anonymous')::boolean,false) or p_user_id is null or auth.uid() is null or auth.uid()<>p_user_id then raise exception 'Not authorized' using errcode='42501';end if;
 if p_expected_revision is null or p_expected_revision<0 or p_snapshot is null or jsonb_typeof(p_snapshot)<>'object' or octet_length(p_snapshot::text)>2097152 then raise exception 'Invalid progress';end if;
 if exists(select 1 from jsonb_each(p_snapshot) as entry where jsonb_typeof(entry.value)<>'string' or char_length(entry.key)>200) then raise exception 'Invalid progress values';end if;
 if (select count(*) from jsonb_object_keys(p_snapshot))>200 then raise exception 'Too many progress keys';end if;
 if p_expected_revision=0 then
  return query insert into public.game_progress as gp(user_id,snapshot) values(p_user_id,p_snapshot)
    on conflict(user_id) do nothing returning gp.revision;
 else
  return query update public.game_progress as gp set snapshot=p_snapshot,revision=gp.revision+1,updated_at=now()
    where gp.user_id=p_user_id and gp.revision=p_expected_revision returning gp.revision;
 end if;
end;
$$;

commit;
