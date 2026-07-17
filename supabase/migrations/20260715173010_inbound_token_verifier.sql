-- Lets the inbound-email Edge Function verify the webhook token against the
-- Vault secret WITHOUT the secret ever leaving Postgres. Returns a boolean only.
-- service_role-only (not authenticated) so advisor 0029 does not fire.
create or replace function public.verify_inbound_token(candidate text)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select exists (
    select 1 from vault.decrypted_secrets
    where name = 'inbound_webhook_secret'
      and decrypted_secret = candidate
  );
$$;
revoke execute on function public.verify_inbound_token(text) from public, anon, authenticated;
grant execute on function public.verify_inbound_token(text) to service_role;
