-- The project carried legacy default privileges: anon + authenticated held ALL
-- on every public table (found by DB test T8 — plan column was client-updatable).
-- Revoke everything, then re-grant the explicit allowlist.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
-- NOTE: on hosted Supabase this USAGE revoke is effectively a no-op (anon keeps
-- schema USAGE through the platform role hierarchy). It is harmless and kept for
-- intent, but the real anon lockout is the zero table grants below — verified by
-- foundation.test.sql T10.
revoke usage on schema public from anon;

-- Future objects created by postgres must start closed too.
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;

-- Re-grant the allowlist (mirrors rls_grants migration).
grant usage on schema public to authenticated;

-- Full owner-CRUD tables
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.sender_addresses to authenticated;
grant select, insert, update, delete on public.expenses to authenticated;
grant select, insert, update, delete on public.merchant_rules to authenticated;
grant select, insert, update, delete on public.budgets to authenticated;
grant select, insert, update, delete on public.reports to authenticated;
grant select, insert, update, delete on public.report_expenses to authenticated;

-- users: read own; update ONLY home_currency
grant select on public.users to authenticated;
grant update (home_currency) on public.users to authenticated;

-- receipts: owner insert + select
grant select, insert on public.receipts to authenticated;

-- match_proposals: read + resolve only
grant select on public.match_proposals to authenticated;
grant update (status, resolved_at) on public.match_proposals to authenticated;

-- Owner read-only
grant select on public.transactions to authenticated;
grant select on public.bank_connections to authenticated;
grant select on public.bank_connection_events to authenticated;
grant select on public.inbound_emails to authenticated;
grant select on public.sync_records to authenticated;