-- updated_at maintenance ------------------------------------------------
create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

do $$
declare t text;
begin
  foreach t in array array[
    'users','categories','sender_addresses','inbound_emails','receipts',
    'bank_connections','transactions','expenses','match_proposals',
    'merchant_rules','budgets','reports','sync_records'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I
         for each row execute function public.set_updated_at()', t);
  end loop;
end;
$$;

-- signup: profile row + unguessable alias + seeded categories -----------
-- SECURITY DEFINER is required (fires as supabase_auth_admin, which cannot
-- write public tables). Mitigations per checklist: empty search_path,
-- EXECUTE revoked below, and it only writes rows for NEW.id.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.users (id, email, inbound_alias)
  values (
    new.id,
    coalesce(new.email, ''),
    'u-' || encode(extensions.gen_random_bytes(9), 'hex')  -- 72 bits, unguessable
  );
  insert into public.categories (user_id, name) values
    (new.id, 'Meals & Entertainment'),
    (new.id, 'Travel'),
    (new.id, 'Office Supplies'),
    (new.id, 'Software & Subscriptions'),
    (new.id, 'Advertising & Marketing'),
    (new.id, 'Professional Services'),
    (new.id, 'Utilities & Phone'),
    (new.id, 'Rent & Lease'),
    (new.id, 'Insurance'),
    (new.id, 'Vehicle & Fuel'),
    (new.id, 'Uncategorized');
  return new;
end;
$$;
revoke execute on function public.handle_new_user() from public, anon, authenticated;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- plan limits (server-side enforcement; free = 1 connection, 1 budget) --
create or replace function public.enforce_free_connection_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select plan from public.users where id = new.user_id) = 'free'
     and (select count(*) from public.bank_connections
            where user_id = new.user_id and status <> 'removed') >= 1 then
    raise exception 'PLAN_LIMIT: free plan allows one bank connection';
  end if;
  return new;
end;
$$;
create trigger bank_connections_plan_limit
  before insert on public.bank_connections
  for each row execute function public.enforce_free_connection_limit();

create or replace function public.enforce_free_budget_limit()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if (select plan from public.users where id = new.user_id) = 'free'
     and (select count(*) from public.budgets where user_id = new.user_id) >= 1 then
    raise exception 'PLAN_LIMIT: free plan allows one budget';
  end if;
  return new;
end;
$$;
create trigger budgets_plan_limit
  before insert on public.budgets
  for each row execute function public.enforce_free_budget_limit();
