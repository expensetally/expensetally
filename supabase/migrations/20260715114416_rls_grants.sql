-- Enable RLS everywhere first.
do $$
declare t text;
begin
  foreach t in array array[
    'users','categories','sender_addresses','inbound_emails','receipts',
    'bank_connections','bank_connection_events','transactions','expenses',
    'match_proposals','merchant_rules','budgets','reports','report_expenses',
    'sync_records'
  ] loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end;
$$;

-- Since 2026-04, public tables are not auto-exposed: grants are the allowlist.
-- anon gets NOTHING (no public data in this product).
grant usage on schema public to authenticated;

-- Full owner-CRUD tables --------------------------------------------------
do $$
declare t text;
begin
  foreach t in array array[
    'categories','sender_addresses','expenses','merchant_rules','budgets',
    'reports','report_expenses'
  ] loop
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_insert_own" on public.%1$I for insert to authenticated
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_update_own" on public.%1$I for update to authenticated
         using ((select auth.uid()) = user_id)
         with check ((select auth.uid()) = user_id)', t);
    execute format(
      'create policy "%1$s_delete_own" on public.%1$I for delete to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;

-- users: read own; update ONLY home_currency (plan/alias are server-managed) --
grant select on public.users to authenticated;
grant update (home_currency) on public.users to authenticated;
create policy "users_select_own" on public.users for select to authenticated
  using ((select auth.uid()) = id);
create policy "users_update_own" on public.users for update to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- receipts: owner insert (client capture) + select; worker (service role) updates --
grant select, insert on public.receipts to authenticated;
create policy "receipts_select_own" on public.receipts for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "receipts_insert_own" on public.receipts for insert to authenticated
  with check ((select auth.uid()) = user_id);

-- match_proposals: owner reads; owner may resolve (status/resolved_at only) --
grant select on public.match_proposals to authenticated;
grant update (status, resolved_at) on public.match_proposals to authenticated;
create policy "match_proposals_select_own" on public.match_proposals for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "match_proposals_update_own" on public.match_proposals for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Owner read-only (all writes via service role / Edge Functions) ----------
do $$
declare t text;
begin
  foreach t in array array[
    'transactions','bank_connections','bank_connection_events','inbound_emails','sync_records'
  ] loop
    execute format('grant select on public.%I to authenticated', t);
    execute format(
      'create policy "%1$s_select_own" on public.%1$I for select to authenticated
         using ((select auth.uid()) = user_id)', t);
  end loop;
end;
$$;
