-- Foundation DB test suite — 15 assertions, self-contained, always rolls back.
-- Run via Supabase MCP execute_sql (or psql) against the dev project.
-- Success = a single row 'ALL 15 TESTS PASSED'. Any failure raises TEST FAIL Tn.
-- (This project runs no local Docker stack; pgTAP/`supabase test db` is not used.
--  Assertions are plain DO blocks so the suite runs over any SQL connection.)
--
-- Covers: signup trigger (profile, 11 seeded categories, u-[18 hex] alias),
-- RLS isolation between users, RLS insert spoof rejection, owner insert,
-- plan-column lockdown (column grants), home_currency updatability,
-- anon total lockout, free-plan limits (1 connection, 1 budget),
-- premium lifting limits, expenses origin CHECK, reports workflow-column absence.

begin;

insert into auth.users (id, email) values
  ('00000000-0000-4000-8000-00000000000a', 'alice@test.local'),
  ('00000000-0000-4000-8000-00000000000b', 'bob@test.local');

do $$
begin
  if (select count(*) from public.users where id = '00000000-0000-4000-8000-00000000000a') <> 1 then
    raise exception 'TEST FAIL T1: profile row not created';
  end if;
  if (select count(*) from public.categories where user_id = '00000000-0000-4000-8000-00000000000a') <> 11 then
    raise exception 'TEST FAIL T2: expected 11 seeded categories';
  end if;
  if not (select inbound_alias ~ '^u-[0-9a-f]{18}$' from public.users where id = '00000000-0000-4000-8000-00000000000a') then
    raise exception 'TEST FAIL T3: alias format wrong';
  end if;
end $$;

insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on) values
  ('00000000-0000-4000-8000-00000000000a', 'manual', 'Alice Cafe', 500, 'USD', '2026-07-01'),
  ('00000000-0000-4000-8000-00000000000b', 'manual', 'Bob Diner', 700, 'USD', '2026-07-02');

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);

do $$
begin
  if (select count(*) from public.expenses) <> 1 then
    raise exception 'TEST FAIL T4: alice should see exactly 1 expense, sees %',
      (select count(*) from public.expenses);
  end if;
  if (select merchant from public.expenses) <> 'Alice Cafe' then
    raise exception 'TEST FAIL T5: alice sees someone else''s expense';
  end if;
  begin
    insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on)
      values ('00000000-0000-4000-8000-00000000000b', 'manual', 'Spoof', 100, 'USD', '2026-07-03');
    raise exception 'TEST FAIL T6: spoof insert for bob was allowed';
  exception
    when insufficient_privilege then null;
    when others then
      if sqlerrm not like '%row-level security%' then
        raise exception 'TEST FAIL T6: unexpected error: %', sqlerrm;
      end if;
  end;
  -- T7: alice CAN insert her own expense (raises on failure, no explicit label)
  insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on)
    values ('00000000-0000-4000-8000-00000000000a', 'manual', 'Own Insert', 200, 'USD', '2026-07-03');
  begin
    update public.users set plan = 'premium' where id = '00000000-0000-4000-8000-00000000000a';
    raise exception 'TEST FAIL T8: plan column was client-updatable';
  exception
    when insufficient_privilege then null;
  end;
  update public.users set home_currency = 'EUR' where id = '00000000-0000-4000-8000-00000000000a';
  if (select home_currency from public.users where id = '00000000-0000-4000-8000-00000000000a') <> 'EUR' then
    raise exception 'TEST FAIL T9: home_currency update did not apply';
  end if;
end $$;

reset role;

set local role anon;
do $$
begin
  begin
    perform count(*) from public.expenses;
    raise exception 'TEST FAIL T10: anon can read expenses';
  exception
    when insufficient_privilege then null;
  end;
end $$;
reset role;

do $$
begin
  insert into public.bank_connections (user_id, provider, provider_item_id)
    values ('00000000-0000-4000-8000-00000000000a', 'plaid', 'item-1');
  begin
    insert into public.bank_connections (user_id, provider, provider_item_id)
      values ('00000000-0000-4000-8000-00000000000a', 'plaid', 'item-2');
    raise exception 'TEST FAIL T11: second free connection was allowed';
  exception
    when others then
      if sqlerrm not like 'PLAN_LIMIT:%' then raise; end if;
  end;
  insert into public.budgets (user_id, amount_minor, currency)
    values ('00000000-0000-4000-8000-00000000000a', 100000, 'USD');
  begin
    insert into public.budgets (user_id, category_id, amount_minor, currency)
      select '00000000-0000-4000-8000-00000000000a', id, 50000, 'USD'
        from public.categories where user_id = '00000000-0000-4000-8000-00000000000a' limit 1;
    raise exception 'TEST FAIL T12: second free budget was allowed';
  exception
    when others then
      if sqlerrm not like 'PLAN_LIMIT:%' then raise; end if;
  end;
  update public.users set plan = 'premium' where id = '00000000-0000-4000-8000-00000000000a';
  insert into public.bank_connections (user_id, provider, provider_item_id)
    values ('00000000-0000-4000-8000-00000000000a', 'plaid', 'item-2');
  if (select count(*) from public.bank_connections where user_id = '00000000-0000-4000-8000-00000000000a') <> 2 then
    raise exception 'TEST FAIL T13: premium user cannot hold two connections';
  end if;
end $$;

do $$
begin
  begin
    insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on)
      values ('00000000-0000-4000-8000-00000000000a', 'matched', 'Bad', 100, 'USD', '2026-07-03');
    raise exception 'TEST FAIL T14: matched origin without FKs was allowed';
  exception
    when check_violation then null;
  end;
end $$;

do $$
begin
  if (select count(*) from information_schema.columns
        where table_schema = 'public' and table_name = 'reports'
          and column_name in ('status', 'approver', 'submitted_at', 'approved_by')) <> 0 then
    raise exception 'TEST FAIL T15: reports table has workflow columns';
  end if;
end $$;

select 'ALL 15 TESTS PASSED' as result;
rollback;