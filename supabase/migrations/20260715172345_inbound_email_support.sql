create index if not exists inbound_emails_user_created_idx
  on public.inbound_emails (user_id, created_at desc);
create index if not exists inbound_emails_status_idx
  on public.inbound_emails (status) where status in ('quarantined', 'failed');

-- Quarantine release: record a reprocess request safely (owner-only). The
-- worker that acts on release_requested_at is a 3A follow-up.
alter table public.inbound_emails
  add column if not exists release_requested_at timestamptz;

-- NOTE: this migration originally created request_email_release as SECURITY
-- DEFINER; the immediately following migration (inbound_release_invoker)
-- replaces it with a SECURITY INVOKER function + column-scoped UPDATE grant to
-- clear advisor 0029. See that file for the final shape.
create or replace function public.request_email_release(email_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.inbound_emails
    set release_requested_at = now()
    where id = email_id
      and user_id = (select auth.uid())
      and status = 'quarantined';
end;
$$;
revoke execute on function public.request_email_release(uuid) from public, anon;
grant execute on function public.request_email_release(uuid) to authenticated;

-- Webhook shared secret is seeded in Vault out-of-band via execute_sql (kept out
-- of the repo). Guard keeps this idempotent.
select vault.create_secret('<set-out-of-band-via-execute_sql>', 'inbound_webhook_secret')
  where not exists (select 1 from vault.secrets where name = 'inbound_webhook_secret');
