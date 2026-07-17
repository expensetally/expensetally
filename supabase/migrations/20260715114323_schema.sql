create extension if not exists pgcrypto with schema extensions;

-- ── users ─────────────────────────────────────────────────────────────
create table public.users (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  plan text not null default 'free' check (plan in ('free', 'premium')),
  home_currency char(3) not null default 'USD',
  inbound_alias text not null unique,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── categories ────────────────────────────────────────────────────────
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  qbo_account_ref text,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, name)
);

-- ── sender_addresses ──────────────────────────────────────────────────
create table public.sender_addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  email text not null,
  verified_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, email)
);

-- ── inbound_emails (user_id nullable: unresolved-alias rows) ─────────
create table public.inbound_emails (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade,
  alias text not null,
  from_address text not null,
  subject text,
  raw_ref text not null,
  status text not null check (status in ('processed', 'quarantined', 'bounced', 'failed')),
  failure_reason text,
  receipt_ids uuid[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── receipts ──────────────────────────────────────────────────────────
create table public.receipts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  storage_path text not null,
  channel text not null check (channel in ('photo', 'email', 'upload')),
  inbound_email_id uuid references public.inbound_emails(id) on delete set null,
  extraction_status text not null default 'pending'
    check (extraction_status in ('pending', 'processing', 'done', 'failed')),
  extraction_provider text,
  raw_extraction jsonb,
  extracted jsonb,
  captured_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ── bank_connections ──────────────────────────────────────────────────
create table public.bank_connections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  provider text not null check (provider in ('plaid')),
  provider_item_id text not null,
  vault_secret_id uuid,
  institution_id text,
  institution_name text,
  status text not null default 'active'
    check (status in ('active', 'error', 'pending_removal', 'removed')),
  last_synced_at timestamptz,
  removed_at timestamptz,
  removal_reason text check (removal_reason in
    ('user_disconnect', 'downgrade', 'account_deletion', 'inactivity', 'reconciliation')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (provider, provider_item_id)
);

-- ── bank_connection_events (append-only) ──────────────────────────────
create table public.bank_connection_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  connection_id uuid not null references public.bank_connections(id) on delete cascade,
  event text not null check (event in
    ('created', 'sync', 'teardown_requested', 'teardown_confirmed', 'teardown_failed')),
  detail jsonb not null default '{}',
  created_at timestamptz not null default now()
);

-- ── transactions ──────────────────────────────────────────────────────
create table public.transactions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  bank_connection_id uuid not null references public.bank_connections(id) on delete cascade,
  provider_transaction_id text not null,
  amount_minor bigint not null,
  currency char(3) not null,
  merchant_name text,
  description text,
  posted_on date not null,
  pending boolean not null default false,
  raw jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (bank_connection_id, provider_transaction_id)
);

-- ── expenses (the record) ─────────────────────────────────────────────
create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  receipt_id uuid references public.receipts(id) on delete restrict,
  transaction_id uuid references public.transactions(id) on delete restrict,
  origin text not null check (origin in ('receipt', 'transaction', 'matched', 'manual')),
  merchant text not null default '',
  amount_minor bigint not null,
  currency char(3) not null,
  tax_minor bigint,
  spent_on date not null,
  category_id uuid references public.categories(id) on delete set null,
  notes text,
  tags text[] not null default '{}',
  billable boolean not null default false,
  reimbursable boolean not null default false,
  needs_review boolean not null default false,
  match_confidence numeric,
  matched_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint expenses_origin_consistent check (
    (origin = 'manual'      and receipt_id is null     and transaction_id is null) or
    (origin = 'receipt'     and receipt_id is not null and transaction_id is null) or
    (origin = 'transaction' and receipt_id is null     and transaction_id is not null) or
    (origin = 'matched'     and receipt_id is not null and transaction_id is not null)
  )
);
create index expenses_user_spent_idx on public.expenses (user_id, spent_on desc);
create index expenses_user_category_idx on public.expenses (user_id, category_id);

-- ── match_proposals ───────────────────────────────────────────────────
create table public.match_proposals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  transaction_id uuid references public.transactions(id) on delete cascade,
  duplicate_expense_id uuid references public.expenses(id) on delete cascade,
  kind text not null default 'match' check (kind in ('match', 'duplicate')),
  score numeric not null,
  status text not null default 'proposed' check (status in ('proposed', 'accepted', 'rejected')),
  auto boolean not null default false,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint match_proposals_kind_consistent check (
    (kind = 'match'     and transaction_id is not null and duplicate_expense_id is null) or
    (kind = 'duplicate' and transaction_id is null     and duplicate_expense_id is not null)
  )
);
create unique index match_proposals_match_pair_idx
  on public.match_proposals (expense_id, transaction_id) where kind = 'match';
create unique index match_proposals_dup_pair_idx
  on public.match_proposals (expense_id, duplicate_expense_id) where kind = 'duplicate';

-- ── merchant_rules ────────────────────────────────────────────────────
create table public.merchant_rules (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  merchant_normalized text not null,
  category_id uuid not null references public.categories(id) on delete cascade,
  times_applied integer not null default 0,
  last_applied_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, merchant_normalized)
);

-- ── budgets ───────────────────────────────────────────────────────────
create table public.budgets (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  category_id uuid references public.categories(id) on delete cascade,
  amount_minor bigint not null check (amount_minor > 0),
  currency char(3) not null,
  period text not null default 'monthly' check (period = 'monthly'),
  alert_threshold_pct integer not null default 80 check (alert_threshold_pct between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index budgets_one_overall_idx on public.budgets (user_id) where category_id is null;
create unique index budgets_per_category_idx on public.budgets (user_id, category_id)
  where category_id is not null;

-- ── reports (container only — NO status, NO approver, ever in V1) ────
create table public.reports (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  name text not null,
  date_from date not null,
  date_to date not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint reports_range_valid check (date_from <= date_to)
);

create table public.report_expenses (
  report_id uuid not null references public.reports(id) on delete cascade,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (report_id, expense_id)
);

-- ── sync_records ──────────────────────────────────────────────────────
create table public.sync_records (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  expense_id uuid not null references public.expenses(id) on delete cascade,
  connector text not null default 'qbo' check (connector in ('qbo')),
  status text not null default 'pending' check (status in ('pending', 'synced', 'failed')),
  attempts integer not null default 0,
  last_error text,
  external_id text,
  synced_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (expense_id, connector)
);
