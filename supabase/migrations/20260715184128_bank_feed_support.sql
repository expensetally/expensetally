alter table public.bank_connections add column if not exists sync_cursor text;

-- service-role-only: return the bank-provider API creds (adapter needs the values).
create or replace function public.get_provider_creds()
returns table(client_id text, secret text, env text)
language sql security definer set search_path = '' as $$
  select
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_client_id'),
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_secret'),
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_env');
$$;
revoke execute on function public.get_provider_creds() from public, anon, authenticated;
grant execute on function public.get_provider_creds() to service_role;

-- service-role-only: store / read / delete a per-connection access token in Vault.
create or replace function public.store_connection_secret(secret_value text, secret_name text)
returns uuid language sql security definer set search_path = '' as $$
  select vault.create_secret(secret_value, secret_name);
$$;
create or replace function public.get_connection_secret(secret_id uuid)
returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where id = secret_id;
$$;
create or replace function public.delete_connection_secret(secret_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from vault.secrets where id = secret_id;
$$;
revoke execute on function public.store_connection_secret(text,text) from public, anon, authenticated;
revoke execute on function public.get_connection_secret(uuid) from public, anon, authenticated;
revoke execute on function public.delete_connection_secret(uuid) from public, anon, authenticated;
grant execute on function public.store_connection_secret(text,text) to service_role;
grant execute on function public.get_connection_secret(uuid) to service_role;
grant execute on function public.delete_connection_secret(uuid) to service_role;

-- Downgrade premium->free: mark excess connections pending_removal (keep oldest active).
create or replace function public.mark_excess_connections_on_downgrade()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan = 'free' and old.plan = 'premium' then
    update public.bank_connections
      set status = 'pending_removal', removal_reason = 'downgrade'
      where user_id = new.id and status = 'active'
        and id <> (
          select id from public.bank_connections
          where user_id = new.id and status = 'active'
          order by created_at asc limit 1
        );
  end if;
  return new;
end;
$$;
create trigger users_downgrade_teardown
  after update of plan on public.users
  for each row execute function public.mark_excess_connections_on_downgrade();

create index if not exists bank_connections_pending_removal_idx
  on public.bank_connections (status) where status = 'pending_removal';
