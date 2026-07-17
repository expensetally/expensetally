# Phase 1: Foundation — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A building monorepo with the full Supabase schema + RLS migrated, generated types in `packages/core`, tested money math, and working email auth on web and mobile.

**Architecture:** pnpm + Turborepo monorepo (`apps/mobile` Expo, `apps/web` Next.js, `packages/core` shared). Supabase is the backend: imperative SQL migrations define 15 tables with owner-only RLS, signup triggers, and server-side plan-limit triggers; pgTAP tests prove isolation and limits. Types are generated from the schema into core — never hand-written.

**Tech Stack:** TypeScript ≥5.5 (supabase-js requires TS 5.0+), pnpm, Turborepo, Vitest, Zod, Supabase CLI (local Docker stack), Next.js 15 (App Router) + @supabase/ssr, Expo (latest stable SDK) + expo-router + @supabase/supabase-js + AsyncStorage.

## Global Constraints

Every task's requirements implicitly include these (from the spec and user directives):

- **🚫 NO GIT COMMITS without explicit user permission.** At every "Commit" step: show the proposed message, ask the user, and only run `git commit` if they approve. If declined, continue to the next step — never batch up an unapproved commit later.
- All money as `bigint` **integer minor units** + `char(3)` currency code. **Never floats. Never numeric for money.**
- All timestamps `timestamptz` in UTC.
- **RLS enabled on every table**, owner-only (`(select auth.uid()) = user_id`). New public tables are NOT auto-exposed to the Data API (Supabase change 2026-04-28) — every table needs explicit `GRANT`s, which is our allowlist.
- Plan limits enforced **server-side only** (DB triggers) — the client is never the enforcement point.
- No provider names (`plaid`, `mindee`, `postmark`, etc.) outside adapter modules — Phase 1 code contains none at all.
- Secrets from env vars only. Web client uses only `NEXT_PUBLIC_*` publishable/anon keys; mobile only `EXPO_PUBLIC_*`. **service_role key never appears in `apps/*`.**
- Reports carry **no status/approver/submit concepts** — the schema in this plan must stay that way.
- Visual tokens come from `docs/design-system.md` (cream `#F2F3E8`, surface `#FBFCF8`, ink `#171717`, pill `#080807`, lime `#E7FE55`, lime-deep `#D3E84D`, info `#BEE7EB`, muted `#A4A69C`).
- Copy is ours, plain-spoken: "Sign in", "Create account" — no jargon, no kit strings.
- **Blocked-credential fallback:** the Supabase **service role key / DB password / account access token are not yet provided**. All DB work runs against the **local** stack (`supabase start`, requires Docker Desktop). Tasks that would touch the remote project are marked ⛔ and must stop and ask the user rather than improvise.

**Environment prerequisites (verify in Task 1):** Node ≥20, pnpm ≥9 (`corepack enable`), Supabase CLI ≥2.81 (`scoop install supabase` or download from github.com/supabase/cli/releases), Docker Desktop running.

---

### Task 1: Monorepo scaffold

**Files:**
- Create: `package.json`, `pnpm-workspace.yaml`, `turbo.json`, `tsconfig.base.json`, `.npmrc`, `.prettierrc`, `.env.example`
- Modify: `.gitignore` (append monorepo entries if missing)

**Interfaces:**
- Consumes: nothing (first task).
- Produces: workspace layout `apps/*`, `packages/*`; `tsconfig.base.json` all later packages extend; turbo tasks `build`, `test`, `lint`, `typecheck`.

- [ ] **Step 1: Verify toolchain**

Run: `node -v && corepack enable && pnpm -v && supabase --version && docker info --format "{{.ServerVersion}}"`
Expected: Node ≥20, pnpm ≥9, supabase ≥2.81, a Docker version string. If Docker or the CLI is missing, STOP and tell the user what to install — do not work around it.

- [ ] **Step 2: Write root files**

`package.json`:
```json
{
  "name": "expense-tally",
  "private": true,
  "packageManager": "pnpm@9.15.0",
  "engines": { "node": ">=20" },
  "scripts": {
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint",
    "typecheck": "turbo run typecheck",
    "gen:types": "supabase gen types typescript --local > packages/core/src/database.types.ts"
  },
  "devDependencies": {
    "turbo": "^2.5.0",
    "prettier": "^3.5.0",
    "typescript": "^5.7.0"
  }
}
```

`pnpm-workspace.yaml`:
```yaml
packages:
  - "apps/*"
  - "packages/*"
```

`turbo.json`:
```json
{
  "$schema": "https://turbo.build/schema.json",
  "tasks": {
    "build": { "dependsOn": ["^build"], "outputs": ["dist/**", ".next/**", "!.next/cache/**"] },
    "test": { "dependsOn": ["^build"] },
    "lint": {},
    "typecheck": { "dependsOn": ["^build"] }
  }
}
```

`tsconfig.base.json`:
```json
{
  "compilerOptions": {
    "strict": true,
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "bundler",
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "noUncheckedIndexedAccess": true
  }
}
```

`.npmrc`:
```
save-exact=true
```

`.prettierrc`:
```json
{ "semi": false, "singleQuote": true, "printWidth": 100 }
```

`.env.example`:
```
SUPABASE_URL=
SUPABASE_ANON_KEY=
SUPABASE_PUBLISHABLE_KEY=
# server-side only — never referenced from apps/*:
SUPABASE_SERVICE_ROLE_KEY=
```

Append to `.gitignore` (keep existing content):
```
coverage/
*.tsbuildinfo
.vercel/
supabase/.temp/
```

- [ ] **Step 3: Install and verify**

Run: `pnpm install`
Expected: lockfile created, `turbo`, `prettier`, `typescript` in root `node_modules`. `pnpm turbo run build` prints "No tasks were executed" (no packages yet) with exit 0.

- [ ] **Step 4: Commit (gated)**

Ask the user: "Commit `chore: monorepo scaffold (pnpm + turborepo)`?" Only on explicit yes:
```bash
git add package.json pnpm-workspace.yaml turbo.json tsconfig.base.json .npmrc .prettierrc .env.example .gitignore pnpm-lock.yaml
git commit -m "chore: monorepo scaffold (pnpm + turborepo)"
```

---

### Task 2: `packages/core` scaffold + money math (TDD)

**Files:**
- Create: `packages/core/package.json`, `packages/core/tsconfig.json`, `packages/core/vitest.config.ts`, `packages/core/src/index.ts`, `packages/core/src/money.ts`
- Test: `packages/core/src/money.test.ts`

**Interfaces:**
- Consumes: `tsconfig.base.json` (Task 1).
- Produces: package `@expense-tally/core` exporting:
  - `parseAmountToMinor(input: string, currency: string): bigint` — throws `MoneyParseError` on invalid input
  - `formatMinor(amountMinor: bigint, currency: string, locale?: string): string`
  - `addMinor(...amounts: bigint[]): bigint`
  - `minorUnitDigits(currency: string): number`
  - `class MoneyParseError extends Error`

- [ ] **Step 1: Scaffold package**

`packages/core/package.json`:
```json
{
  "name": "@expense-tally/core",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "lint": "prettier --check src"
  },
  "dependencies": { "zod": "^3.24.0" },
  "devDependencies": { "vitest": "^3.0.0", "typescript": "^5.7.0" }
}
```

`packages/core/tsconfig.json`:
```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["vitest/globals"] },
  "include": ["src"]
}
```

`packages/core/vitest.config.ts`:
```ts
import { defineConfig } from 'vitest/config'
export default defineConfig({ test: { globals: true } })
```

`packages/core/src/index.ts`:
```ts
export * from './money'
```

Run: `pnpm install`

- [ ] **Step 2: Write the failing tests**

`packages/core/src/money.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { parseAmountToMinor, formatMinor, addMinor, minorUnitDigits, MoneyParseError } from './money'

describe('minorUnitDigits', () => {
  it('is 2 for USD/EUR, 0 for JPY, 3 for BHD', () => {
    expect(minorUnitDigits('USD')).toBe(2)
    expect(minorUnitDigits('EUR')).toBe(2)
    expect(minorUnitDigits('JPY')).toBe(0)
    expect(minorUnitDigits('BHD')).toBe(3)
  })
})

describe('parseAmountToMinor', () => {
  it('parses decimal strings to minor units', () => {
    expect(parseAmountToMinor('12.34', 'USD')).toBe(1234n)
    expect(parseAmountToMinor('0.05', 'USD')).toBe(5n)
    expect(parseAmountToMinor('1200', 'JPY')).toBe(1200n)
    expect(parseAmountToMinor('1.234', 'BHD')).toBe(1234n)
  })
  it('accepts thousands separators and currency symbols', () => {
    expect(parseAmountToMinor('1,234.56', 'USD')).toBe(123456n)
    expect(parseAmountToMinor('$12.34', 'USD')).toBe(1234n)
  })
  it('rejects too many decimal places for the currency', () => {
    expect(() => parseAmountToMinor('1.234', 'USD')).toThrow(MoneyParseError)
    expect(() => parseAmountToMinor('1.5', 'JPY')).toThrow(MoneyParseError)
  })
  it('rejects garbage, empty, and negative-sign-only input', () => {
    for (const bad of ['', 'abc', '-', '1.2.3', 'NaN', 'Infinity']) {
      expect(() => parseAmountToMinor(bad, 'USD')).toThrow(MoneyParseError)
    }
  })
  it('parses negative amounts (refunds)', () => {
    expect(parseAmountToMinor('-4.20', 'USD')).toBe(-420n)
  })
})

describe('formatMinor', () => {
  it('formats with currency symbol and correct digits', () => {
    expect(formatMinor(1234n, 'USD', 'en-US')).toBe('$12.34')
    expect(formatMinor(1200n, 'JPY', 'en-US')).toBe('¥1,200')
    expect(formatMinor(-420n, 'USD', 'en-US')).toBe('-$4.20')
  })
})

describe('addMinor', () => {
  it('sums bigints exactly, including values beyond Number.MAX_SAFE_INTEGER', () => {
    expect(addMinor(1n, 2n, 3n)).toBe(6n)
    expect(addMinor(9007199254740993n, 2n)).toBe(9007199254740995n)
    expect(addMinor()).toBe(0n)
  })
})
```

- [ ] **Step 3: Run tests to verify they fail**

Run: `pnpm --filter @expense-tally/core test`
Expected: FAIL — `Cannot find module './money'` (or equivalent).

- [ ] **Step 4: Implement `money.ts`**

`packages/core/src/money.ts`:
```ts
export class MoneyParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyParseError'
  }
}

// ISO 4217 currencies with non-2 minor-unit exponents (the common ones we handle).
const ZERO_DIGIT = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'XOF', 'XAF'])
const THREE_DIGIT = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND', 'IQD', 'LYD'])

export function minorUnitDigits(currency: string): number {
  const c = currency.toUpperCase()
  if (ZERO_DIGIT.has(c)) return 0
  if (THREE_DIGIT.has(c)) return 3
  return 2
}

export function parseAmountToMinor(input: string, currency: string): bigint {
  const digits = minorUnitDigits(currency)
  // strip currency symbols, spaces, and thousands separators
  const cleaned = input.replace(/[^\d.\-]/g, '')
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(cleaned)
  if (!m || cleaned === '' || (!m[2] && !m[3])) {
    throw new MoneyParseError(`Not a valid amount: "${input}"`)
  }
  const [, sign, whole, frac = ''] = m
  if (frac.length > digits) {
    throw new MoneyParseError(`${currency} allows ${digits} decimal places, got "${input}"`)
  }
  const minor = BigInt(whole + frac.padEnd(digits, '0'))
  return sign ? -minor : minor
}

export function formatMinor(amountMinor: bigint, currency: string, locale = 'en-US'): string {
  const digits = minorUnitDigits(currency)
  const negative = amountMinor < 0n
  const abs = negative ? -amountMinor : amountMinor
  const s = abs.toString().padStart(digits + 1, '0')
  const whole = s.slice(0, s.length - digits) || '0'
  const frac = digits > 0 ? `.${s.slice(s.length - digits)}` : ''
  // Format via Intl using a decimal string — never via float arithmetic.
  const fmt = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  const formatted = fmt.format(`${whole}${frac}` as unknown as number)
  return negative ? `-${formatted}` : formatted
}

export function addMinor(...amounts: bigint[]): bigint {
  return amounts.reduce((a, b) => a + b, 0n)
}
```

Note for the implementer: `Intl.NumberFormat.format` accepts a decimal **string** (spec: StringNumericLiteral) — passing the string avoids float rounding for large values. The cast is because older TS lib types only declare `number | bigint`. If the installed TS lib types reject it, use `fmt.format(`${whole}${frac}` as unknown as number)` exactly as shown; do NOT convert to float math.

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @expense-tally/core test`
Expected: all money tests PASS. If `formatMinor` locale output differs on your ICU (e.g. `￥`), adjust the *test's* expected literal to the actual full-ICU output only after confirming it's a symbol variant, not a value error.

- [ ] **Step 6: Commit (gated)**

Ask the user; only on yes:
```bash
git add packages/core
git commit -m "feat(core): money math on integer minor units with tests"
```

---

### Task 3: Zod validation schemas (TDD)

**Files:**
- Create: `packages/core/src/validation.ts`
- Modify: `packages/core/src/index.ts` (add `export * from './validation'`)
- Test: `packages/core/src/validation.test.ts`

**Interfaces:**
- Consumes: nothing from Task 2 (independent of money.ts).
- Produces: `expenseInsertSchema`, `categoryInsertSchema`, `budgetInsertSchema` (zod schemas) and inferred types `ExpenseInsertInput`, `CategoryInsertInput`, `BudgetInsertInput`.

- [ ] **Step 1: Write the failing tests**

`packages/core/src/validation.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { expenseInsertSchema, categoryInsertSchema, budgetInsertSchema } from './validation'

const validExpense = {
  merchant: 'Blue Bottle',
  amount_minor: 1234n,
  currency: 'USD',
  spent_on: '2026-07-14',
  origin: 'manual' as const,
}

describe('expenseInsertSchema', () => {
  it('accepts a minimal manual expense', () => {
    const r = expenseInsertSchema.parse(validExpense)
    expect(r.billable).toBe(false)
    expect(r.tags).toEqual([])
  })
  it('rejects float amounts and non-ISO currency', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, amount_minor: 12.34 })).toThrow()
    expect(() => expenseInsertSchema.parse({ ...validExpense, currency: 'usd$' })).toThrow()
  })
  it('rejects invalid dates', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, spent_on: '14/07/2026' })).toThrow()
  })
  it('rejects unknown origin', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, origin: 'approved' })).toThrow()
  })
})

describe('categoryInsertSchema', () => {
  it('requires a non-empty trimmed name', () => {
    expect(categoryInsertSchema.parse({ name: ' Meals ' }).name).toBe('Meals')
    expect(() => categoryInsertSchema.parse({ name: '   ' })).toThrow()
  })
})

describe('budgetInsertSchema', () => {
  it('requires positive amount and monthly period', () => {
    const r = budgetInsertSchema.parse({ amount_minor: 50000n, currency: 'USD' })
    expect(r.period).toBe('monthly')
    expect(r.alert_threshold_pct).toBe(80)
    expect(() => budgetInsertSchema.parse({ amount_minor: 0n, currency: 'USD' })).toThrow()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @expense-tally/core test -- validation`
Expected: FAIL — `Cannot find module './validation'`.

- [ ] **Step 3: Implement**

`packages/core/src/validation.ts`:
```ts
import { z } from 'zod'

const currencyCode = z
  .string()
  .length(3)
  .regex(/^[A-Za-z]{3}$/)
  .transform((s) => s.toUpperCase())

const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'expected YYYY-MM-DD')
const minorUnits = z.bigint()

export const expenseInsertSchema = z.object({
  merchant: z.string().trim().min(1).max(200),
  amount_minor: minorUnits,
  currency: currencyCode,
  tax_minor: minorUnits.nullish(),
  spent_on: isoDate,
  origin: z.enum(['receipt', 'transaction', 'matched', 'manual']),
  category_id: z.string().uuid().nullish(),
  notes: z.string().max(2000).nullish(),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  billable: z.boolean().default(false),
  reimbursable: z.boolean().default(false),
})
export type ExpenseInsertInput = z.infer<typeof expenseInsertSchema>

export const categoryInsertSchema = z.object({
  name: z.string().trim().min(1).max(80),
  qbo_account_ref: z.string().max(120).nullish(),
})
export type CategoryInsertInput = z.infer<typeof categoryInsertSchema>

export const budgetInsertSchema = z.object({
  category_id: z.string().uuid().nullish(),
  amount_minor: minorUnits.refine((v) => v > 0n, 'budget must be positive'),
  currency: currencyCode,
  period: z.literal('monthly').default('monthly'),
  alert_threshold_pct: z.number().int().min(1).max(100).default(80),
})
export type BudgetInsertInput = z.infer<typeof budgetInsertSchema>
```

Add to `packages/core/src/index.ts`:
```ts
export * from './validation'
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @expense-tally/core test`
Expected: money + validation suites PASS.

- [ ] **Step 5: Commit (gated)**

Ask the user; only on yes:
```bash
git add packages/core
git commit -m "feat(core): zod validation schemas for expenses, categories, budgets"
```

---

### Task 4: Supabase local stack + schema migration

**Files:**
- Create: `supabase/config.toml` (via `supabase init`), `supabase/migrations/<ts>_schema.sql` (via `supabase migration new schema`)

**Interfaces:**
- Consumes: Supabase CLI + Docker (verified Task 1).
- Produces: 15 tables in `public` used by every later task; local stack on `http://127.0.0.1:54321`.

- [ ] **Step 1: Init and start the local stack**

Run (from repo root): `supabase init` then `supabase start`
Expected: config.toml created; `supabase start` prints local URLs + local anon/service keys. ⛔ Do NOT run `supabase link` or anything touching the remote project — remote credentials are pending; local only.

- [ ] **Step 2: Create the migration file**

Run: `supabase migration new schema`
Paste the following into the generated `supabase/migrations/<timestamp>_schema.sql`:

```sql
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
```

- [ ] **Step 3: Apply and verify**

Run: `supabase db reset`
Expected: migration applies cleanly. Then verify:
`supabase db query "select count(*) from information_schema.tables where table_schema='public'"` → 15. (If `db query` is unavailable in your CLI version, use `docker exec supabase_db_expense-tally psql -U postgres -c "..."` — find the container with `docker ps`.)

- [ ] **Step 4: Commit (gated)**

Ask the user; only on yes:
```bash
git add supabase
git commit -m "feat(db): schema migration — 15 tables, money as bigint minor units"
```

---

### Task 5: Functions + triggers migration (signup, updated_at, plan limits)

**Files:**
- Create: `supabase/migrations/<ts>_functions_triggers.sql` (via `supabase migration new functions_triggers`)

**Interfaces:**
- Consumes: Task 4 tables.
- Produces: on-signup profile + seeded categories + unguessable `inbound_alias`; `updated_at` maintenance; `PLAN_LIMIT`-prefixed exceptions later app code relies on (`PLAN_LIMIT: free plan allows one bank connection` / `...one budget`).

- [ ] **Step 1: Create the migration**

Run: `supabase migration new functions_triggers`, then paste:

```sql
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
```

- [ ] **Step 2: Apply and verify**

Run: `supabase db reset`
Then verify signup wiring:
`supabase db query "insert into auth.users (id, email) values (gen_random_uuid(), 'probe@test.local'); select (select count(*) from public.users where email='probe@test.local') as profiles, (select count(*) from public.categories) as cats"`
Expected: `profiles = 1`, `cats = 11`.

- [ ] **Step 3: Commit (gated)**

Ask the user; only on yes:
```bash
git add supabase/migrations
git commit -m "feat(db): signup trigger, updated_at, server-side plan-limit triggers"
```

---

### Task 6: RLS policies + grants migration

**Files:**
- Create: `supabase/migrations/<ts>_rls_grants.sql` (via `supabase migration new rls_grants`)

**Interfaces:**
- Consumes: Tasks 4–5.
- Produces: the access model every client depends on. Owner-CRUD tables: `expenses`, `categories`, `merchant_rules`, `budgets`, `reports`, `report_expenses`, `sender_addresses`. Owner read + limited: `users` (update `home_currency` only), `match_proposals` (update `status`/`resolved_at` only), `receipts` (insert+select). Owner read-only: `transactions`, `bank_connections`, `bank_connection_events`, `inbound_emails`, `sync_records`.

- [ ] **Step 1: Create the migration**

Run: `supabase migration new rls_grants`, then paste:

```sql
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
```

- [ ] **Step 2: Apply and run advisors**

Run: `supabase db reset` then `supabase db advisors`
Expected: reset clean; advisors report no RLS-disabled or policy-less-table errors for `public`. Fix anything it flags before proceeding.

- [ ] **Step 3: Commit (gated)**

Ask the user; only on yes:
```bash
git add supabase/migrations
git commit -m "feat(db): owner-only RLS + explicit grants on all 15 tables"
```

---

### Task 7: Storage buckets migration

**Files:**
- Create: `supabase/migrations/<ts>_storage.sql` (via `supabase migration new storage`)

**Interfaces:**
- Consumes: Task 6 RLS conventions.
- Produces: private buckets `receipts` (client path convention `<auth.uid()>/<receipt-id>.<ext>` — Phase 2 capture code relies on this) and `inbound-mail` (service-role only).

- [ ] **Step 1: Create the migration**

Run: `supabase migration new storage`, then paste:

```sql
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', false), ('inbound-mail', 'inbound-mail', false)
on conflict (id) do nothing;

-- Originals are retained permanently: owners may add and read,
-- never update or delete. No policies at all for inbound-mail
-- (service role only).
create policy "receipts_objects_insert_own" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "receipts_objects_select_own" on storage.objects
  for select to authenticated
  using (bucket_id = 'receipts' and (storage.foldername(name))[1] = (select auth.uid())::text);
```

- [ ] **Step 2: Apply and verify**

Run: `supabase db reset`
Then: `supabase db query "select id, public from storage.buckets order by id"`
Expected: `inbound-mail | f` and `receipts | f`.

- [ ] **Step 3: Commit (gated)**

Ask the user; only on yes:
```bash
git add supabase/migrations
git commit -m "feat(db): private storage buckets for receipts and inbound mail"
```

---

### Task 8: pgTAP tests — RLS isolation, plan limits, constraints

**Files:**
- Create: `supabase/tests/database/foundation.test.sql`

**Interfaces:**
- Consumes: everything from Tasks 4–7.
- Produces: the regression suite `supabase test db` runs; later phases append files to `supabase/tests/database/`.

- [ ] **Step 1: Write the tests**

`supabase/tests/database/foundation.test.sql`:
```sql
begin;
create extension if not exists pgtap with schema extensions;
select plan(12);

-- Fixture users (signup trigger fires: profiles + categories + alias).
insert into auth.users (id, email) values
  ('00000000-0000-0000-0000-00000000000a', 'alice@test.local'),
  ('00000000-0000-0000-0000-00000000000b', 'bob@test.local');

-- 1-2: signup trigger seeded profile + 11 categories
select is(
  (select count(*)::int from public.users where id = '00000000-0000-0000-0000-00000000000a'),
  1, 'signup creates profile row');
select is(
  (select count(*)::int from public.categories where user_id = '00000000-0000-0000-0000-00000000000a'),
  11, 'signup seeds 11 categories');

-- 3: alias is unguessable format
select matches(
  (select inbound_alias from public.users where id = '00000000-0000-0000-0000-00000000000a'),
  '^u-[0-9a-f]{18}$', 'inbound alias is u- + 18 hex chars');

-- Seed one expense per user (as postgres, bypassing RLS).
insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on) values
  ('00000000-0000-0000-0000-00000000000a', 'manual', 'Alice Cafe', 500, 'USD', '2026-07-01'),
  ('00000000-0000-0000-0000-00000000000b', 'manual', 'Bob Diner', 700, 'USD', '2026-07-02');

-- 4-6: RLS isolation as Alice
set local role authenticated;
set local request.jwt.claims to '{"sub":"00000000-0000-0000-0000-00000000000a","role":"authenticated"}';
select is((select count(*)::int from public.expenses), 1, 'alice sees only her expense');
select is((select merchant from public.expenses), 'Alice Cafe', 'and it is hers');
select throws_ok(
  $$insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on)
    values ('00000000-0000-0000-0000-00000000000b', 'manual', 'Spoof', 100, 'USD', '2026-07-03')$$,
  '42501', null, 'alice cannot insert an expense for bob');

-- 7: alice cannot escalate her own plan (column not granted)
select throws_ok(
  $$update public.users set plan = 'premium'
    where id = '00000000-0000-0000-0000-00000000000a'$$,
  '42501', null, 'plan column is not client-updatable');

reset role;

-- 8-9: free-plan limits (as postgres; triggers fire regardless of role)
insert into public.bank_connections (user_id, provider, provider_item_id)
  values ('00000000-0000-0000-0000-00000000000a', 'plaid', 'item-1');
select throws_ok(
  $$insert into public.bank_connections (user_id, provider, provider_item_id)
    values ('00000000-0000-0000-0000-00000000000a', 'plaid', 'item-2')$$,
  'P0001', 'PLAN_LIMIT: free plan allows one bank connection',
  'second free connection rejected');
insert into public.budgets (user_id, amount_minor, currency)
  values ('00000000-0000-0000-0000-00000000000a', 100000, 'USD');
select throws_ok(
  $$insert into public.budgets (user_id, category_id, amount_minor, currency)
    select '00000000-0000-0000-0000-00000000000a', id, 50000, 'USD'
      from public.categories
      where user_id = '00000000-0000-0000-0000-00000000000a' limit 1$$,
  'P0001', 'PLAN_LIMIT: free plan allows one budget',
  'second free budget rejected');

-- 10: premium lifts the connection limit
update public.users set plan = 'premium' where id = '00000000-0000-0000-0000-00000000000a';
insert into public.bank_connections (user_id, provider, provider_item_id)
  values ('00000000-0000-0000-0000-00000000000a', 'plaid', 'item-2');
select is(
  (select count(*)::int from public.bank_connections
     where user_id = '00000000-0000-0000-0000-00000000000a'),
  2, 'premium user can hold two connections');

-- 11: origin consistency CHECK
select throws_ok(
  $$insert into public.expenses (user_id, origin, merchant, amount_minor, currency, spent_on)
    values ('00000000-0000-0000-0000-00000000000a', 'matched', 'Bad', 100, 'USD', '2026-07-03')$$,
  '23514', null, 'matched origin requires both receipt and transaction');

-- 12: reports carry no workflow columns
select is(
  (select count(*)::int from information_schema.columns
     where table_schema = 'public' and table_name = 'reports'
       and column_name in ('status', 'approver', 'submitted_at', 'approved_by')),
  0, 'reports table has no workflow columns');

select * from finish();
rollback;
```

- [ ] **Step 2: Run the suite**

Run: `supabase test db`
Expected: `foundation.test.sql .. ok`, 12/12 pass. If test 6 or 7 reports a different SQLSTATE than `42501`, inspect the actual error (RLS violations on INSERT surface as `42501`; a `new row violates row-level security policy` message is also acceptable — adjust the expected errcode to what Postgres actually raises **only after confirming the write was in fact rejected**).

- [ ] **Step 3: Commit (gated)**

Ask the user; only on yes:
```bash
git add supabase/tests
git commit -m "test(db): pgTAP — RLS isolation, plan limits, constraints"
```

---

### Task 9: Generated types into core

**Files:**
- Create: `packages/core/src/database.types.ts` (generated — never hand-edited)
- Modify: `packages/core/src/index.ts`, `packages/core/package.json` (add supabase-js dep)
- Test: `packages/core/src/types.test.ts`

**Interfaces:**
- Consumes: local DB from Tasks 4–7; root script `gen:types` (Task 1).
- Produces: `Database` type + row aliases apps import: `Expense`, `Receipt`, `Transaction`, `Category`, `Budget`, `Report`, `BankConnection`, `UserProfile` (all `Tables<'...'>` aliases).

- [ ] **Step 1: Generate**

Run: `pnpm gen:types`
Expected: `packages/core/src/database.types.ts` exists, contains `export type Database` and an `expenses` key. ⛔ Local generation only; when remote credentials arrive, the same script gains a `--project-id` variant.

- [ ] **Step 2: Write the failing test**

`packages/core/src/types.test.ts`:
```ts
import { describe, it, expectTypeOf } from 'vitest'
import type { Expense, Category, UserProfile } from './types'

describe('generated type aliases', () => {
  it('expense rows carry the schema shape', () => {
    expectTypeOf<Expense['amount_minor']>().toEqualTypeOf<number>()
    expectTypeOf<Expense['origin']>().toEqualTypeOf<string>()
    expectTypeOf<Expense['tags']>().toEqualTypeOf<string[]>()
    expectTypeOf<Category['name']>().toEqualTypeOf<string>()
    expectTypeOf<UserProfile['plan']>().toEqualTypeOf<string>()
  })
})
```
(Note: PostgREST serializes `bigint` as `number` in generated types; values beyond 2^53 lose precision in JS. Our amounts are cents — real-world safe — and money *arithmetic* happens through `money.ts` bigints. This is a deliberate, documented boundary.)

- [ ] **Step 3: Run test to verify it fails**

Run: `pnpm --filter @expense-tally/core test -- types`
Expected: FAIL — `Cannot find module './types'`.

- [ ] **Step 4: Implement `types.ts` and export**

`packages/core/src/types.ts`:
```ts
import type { Database } from './database.types'

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type UserProfile = Tables<'users'>
export type Category = Tables<'categories'>
export type Receipt = Tables<'receipts'>
export type Transaction = Tables<'transactions'>
export type Expense = Tables<'expenses'>
export type MatchProposal = Tables<'match_proposals'>
export type Budget = Tables<'budgets'>
export type Report = Tables<'reports'>
export type BankConnection = Tables<'bank_connections'>
export type SyncRecord = Tables<'sync_records'>
export type { Database }
```

Add to `packages/core/src/index.ts`:
```ts
export * from './types'
```

- [ ] **Step 5: Run tests + typecheck**

Run: `pnpm --filter @expense-tally/core test && pnpm --filter @expense-tally/core typecheck`
Expected: PASS / no type errors.

- [ ] **Step 6: Commit (gated)**

Ask the user; only on yes:
```bash
git add packages/core
git commit -m "feat(core): generated Database types + row aliases"
```

---

### Task 10: Web app — Next.js + Supabase SSR auth

**Files:**
- Create (via `pnpm create next-app@latest apps/web --ts --app --tailwind --eslint --src-dir --no-import-alias --turbopack`), then add:
  - `apps/web/src/lib/supabase/client.ts`, `apps/web/src/lib/supabase/server.ts`, `apps/web/src/lib/supabase/middleware.ts`
  - `apps/web/src/middleware.ts`
  - `apps/web/src/app/sign-in/page.tsx`, `apps/web/src/app/sign-in/actions.ts`
  - `apps/web/src/app/dashboard/page.tsx`
  - `apps/web/.env.local` (git-ignored), modify `apps/web/src/app/globals.css`, `apps/web/package.json`
- Test: `apps/web` builds + manual auth smoke test

**Interfaces:**
- Consumes: `@expense-tally/core` (`Database` type); local Supabase URL + publishable key from `supabase start` output.
- Produces: `createClient()` (browser) and `createServerSupabase()` (server) used by all later web features; `/dashboard` as the protected shell.

- [ ] **Step 1: Scaffold and wire workspace**

Run: `pnpm create next-app@latest apps/web --ts --app --tailwind --eslint --src-dir --no-import-alias --turbopack`
Then in `apps/web/package.json` add:
```json
"dependencies": { "@expense-tally/core": "workspace:*", "@supabase/ssr": "^0.6.0", "@supabase/supabase-js": "^2.49.0" },
"scripts": { "typecheck": "tsc --noEmit" }
```
Run: `pnpm install`

`apps/web/.env.local` (values from `supabase status` — LOCAL keys, not production):
```
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local anon key from supabase status>
```

- [ ] **Step 2: Design tokens**

Replace the `:root` block in `apps/web/src/app/globals.css` (keep Tailwind directives):
```css
:root {
  --et-bg: #f2f3e8;
  --et-surface: #fbfcf8;
  --et-ink: #171717;
  --et-pill: #080807;
  --et-accent: #e7fe55;
  --et-accent-deep: #d3e84d;
  --et-info: #bee7eb;
  --et-muted: #6f7168; /* design-system muted #A4A69C darkened for WCAG AA on cream */
}
body { background: var(--et-bg); color: var(--et-ink); }
```

- [ ] **Step 3: Supabase clients (current @supabase/ssr getAll/setAll pattern)**

`apps/web/src/lib/supabase/client.ts`:
```ts
import { createBrowserClient } from '@supabase/ssr'
import type { Database } from '@expense-tally/core'

export function createClient() {
  return createBrowserClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!
  )
}
```

`apps/web/src/lib/supabase/server.ts`:
```ts
import { createServerClient } from '@supabase/ssr'
import { cookies } from 'next/headers'
import type { Database } from '@expense-tally/core'

export async function createServerSupabase() {
  const cookieStore = await cookies()
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // called from a Server Component — middleware refreshes sessions
          }
        },
      },
    }
  )
}
```

`apps/web/src/lib/supabase/middleware.ts`:
```ts
import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request })
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
          supabaseResponse = NextResponse.next({ request })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          )
        },
      },
    }
  )

  // Do not insert logic between client creation and getUser() — token refresh.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user && !request.nextUrl.pathname.startsWith('/sign-in')) {
    const url = request.nextUrl.clone()
    url.pathname = '/sign-in'
    return NextResponse.redirect(url)
  }
  return supabaseResponse
}
```

`apps/web/src/middleware.ts`:
```ts
import { type NextRequest } from 'next/server'
import { updateSession } from '@/lib/supabase/middleware'

export async function middleware(request: NextRequest) {
  return await updateSession(request)
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)'],
}
```
(If `--no-import-alias` removed the `@/` alias, use relative imports — check `tsconfig.json`.)

- [ ] **Step 4: Sign-in page + actions**

`apps/web/src/app/sign-in/actions.ts`:
```ts
'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'

export async function signIn(formData: FormData) {
  const supabase = await createServerSupabase()
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`)
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signUp(formData: FormData) {
  const supabase = await createServerSupabase()
  const { error } = await supabase.auth.signUp({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`)
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signOut() {
  const supabase = await createServerSupabase()
  await supabase.auth.signOut()
  redirect('/sign-in')
}
```

`apps/web/src/app/sign-in/page.tsx`:
```tsx
import { signIn, signUp } from './actions'

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  return (
    <main className="min-h-screen flex items-center justify-center p-6">
      <div className="w-full max-w-sm rounded-3xl bg-[var(--et-surface)] p-8 shadow-sm">
        <h1 className="text-3xl font-medium leading-tight mb-6">
          Expense
          <br />
          Tally
        </h1>
        {error && (
          <p role="alert" className="mb-4 rounded-2xl bg-[var(--et-accent)] px-4 py-3 text-sm">
            {error}
          </p>
        )}
        <form className="flex flex-col gap-3">
          <label className="text-sm" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            className="rounded-full bg-[var(--et-bg)] px-5 py-3 outline-none focus:ring-2 focus:ring-[var(--et-accent-deep)]"
          />
          <label className="text-sm" htmlFor="password">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete="current-password"
            className="rounded-full bg-[var(--et-bg)] px-5 py-3 outline-none focus:ring-2 focus:ring-[var(--et-accent-deep)]"
          />
          <button
            formAction={signIn}
            className="mt-3 rounded-full bg-[var(--et-pill)] px-5 py-3.5 text-[var(--et-surface)]"
          >
            Sign in
          </button>
          <button
            formAction={signUp}
            className="rounded-full bg-[var(--et-surface)] px-5 py-3.5 ring-1 ring-[var(--et-ink)]/10"
          >
            Create account
          </button>
        </form>
      </div>
    </main>
  )
}
```

`apps/web/src/app/dashboard/page.tsx`:
```tsx
import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { signOut } from '../sign-in/actions'

export default async function DashboardPage() {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  const { data: profile } = await supabase.from('users').select('*').eq('id', user.id).single()

  return (
    <main className="min-h-screen p-8">
      <div className="mx-auto max-w-4xl">
        <div className="flex items-center justify-between">
          <h1 className="text-3xl font-medium">Hello!</h1>
          <form action={signOut}>
            <button className="rounded-full bg-[var(--et-surface)] px-4 py-2 ring-1 ring-[var(--et-ink)]/10">
              Sign out
            </button>
          </form>
        </div>
        <div className="mt-8 rounded-3xl bg-[var(--et-surface)] p-6">
          <p className="text-sm text-[var(--et-muted)]">Signed in as</p>
          <p className="text-lg">{user.email}</p>
          <p className="mt-2 text-sm text-[var(--et-muted)]">
            Plan: {profile?.plan ?? 'free'} · Forwarding alias: {profile?.inbound_alias}
          </p>
        </div>
      </div>
    </main>
  )
}
```

Also delete the boilerplate `apps/web/src/app/page.tsx` content and replace with a redirect:
```tsx
import { redirect } from 'next/navigation'
export default function Home() {
  redirect('/dashboard')
}
```

- [ ] **Step 5: Verify — build + auth smoke test**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: clean build.
Then with `supabase start` running: `pnpm --filter web dev`, open `http://localhost:3000` → redirected to `/sign-in` → Create account with `test@local.dev` / `password123` → lands on `/dashboard` showing the email, plan `free`, and a `u-…` forwarding alias (proves the signup trigger ran). Sign out returns to `/sign-in`. Report actual results — do not claim success without doing this.

- [ ] **Step 6: Commit (gated)**

Ask the user; only on yes:
```bash
git add apps/web
git commit -m "feat(web): Next.js app with Supabase SSR auth and protected dashboard shell"
```

---

### Task 11: Mobile app — Expo + Supabase auth

**Files:**
- Create (via `pnpm create expo-app@latest apps/mobile --template default`), then add:
  - `apps/mobile/lib/supabase.ts`, `apps/mobile/lib/theme.ts`
  - `apps/mobile/app/sign-in.tsx`
  - Modify: `apps/mobile/app/_layout.tsx`, `apps/mobile/app/(tabs)/index.tsx`, `apps/mobile/package.json`, `apps/mobile/.env` (git-ignored)
- Test: typecheck + Expo export + manual smoke on device/simulator

**Interfaces:**
- Consumes: `@expense-tally/core` (`Database`); local Supabase URL (LAN IP, not 127.0.0.1, when testing on a device).
- Produces: `supabase` client singleton and `theme` tokens all later mobile screens import; session-gated root layout.

- [ ] **Step 1: Scaffold and wire workspace**

Run: `pnpm create expo-app@latest apps/mobile --template default`
Then: `cd apps/mobile && pnpm expo install @supabase/supabase-js @react-native-async-storage/async-storage react-native-url-polyfill`
Add to `apps/mobile/package.json`: `"dependencies": { "@expense-tally/core": "workspace:*" }` and `"scripts": { "typecheck": "tsc --noEmit" }`, then `pnpm install`.
(Expo + pnpm monorepos work out of the box on current SDKs; if Metro can't resolve workspace packages, add `metro.config.js` with `config.watchFolders = [path.resolve(__dirname, '../..')]`.)

`apps/mobile/.env`:
```
EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321
EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY=<local anon key from supabase status>
```

- [ ] **Step 2: Theme + client**

`apps/mobile/lib/theme.ts`:
```ts
export const theme = {
  bg: '#F2F3E8',
  surface: '#FBFCF8',
  ink: '#171717',
  pill: '#080807',
  accent: '#E7FE55',
  accentDeep: '#D3E84D',
  info: '#BEE7EB',
  muted: '#6F7168',
  radius: { card: 26, pill: 999 },
} as const
```

`apps/mobile/lib/supabase.ts`:
```ts
import 'react-native-url-polyfill/auto'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { createClient } from '@supabase/supabase-js'
import { AppState } from 'react-native'
import type { Database } from '@expense-tally/core'

export const supabase = createClient<Database>(
  process.env.EXPO_PUBLIC_SUPABASE_URL!,
  process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
  {
    auth: {
      storage: AsyncStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  }
)

AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh()
  else supabase.auth.stopAutoRefresh()
})
```

- [ ] **Step 3: Session gate + sign-in screen**

Replace `apps/mobile/app/_layout.tsx`:
```tsx
import { useEffect, useState } from 'react'
import { Stack, useRouter, useSegments } from 'expo-router'
import type { Session } from '@supabase/supabase-js'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setReady(true)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!ready) return
    const onSignIn = segments[0] === 'sign-in'
    if (!session && !onSignIn) router.replace('/sign-in')
    if (session && onSignIn) router.replace('/')
  }, [ready, session, segments, router])

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}
    />
  )
}
```

`apps/mobile/app/sign-in.tsx`:
```tsx
import { useState } from 'react'
import { View, Text, TextInput, Pressable, ActivityIndicator, StyleSheet } from 'react-native'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(mode: 'in' | 'up') {
    setBusy(true)
    setError(null)
    const fn =
      mode === 'in'
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({ email, password })
    const { error } = await fn
    if (error) setError(error.message)
    setBusy(false)
  }

  return (
    <View style={styles.screen}>
      <View style={styles.card}>
        <Text style={styles.title}>Expense{'\n'}Tally</Text>
        {error && (
          <Text accessibilityRole="alert" style={styles.error}>
            {error}
          </Text>
        )}
        <TextInput
          style={styles.input}
          placeholder="Email"
          placeholderTextColor={theme.muted}
          autoCapitalize="none"
          keyboardType="email-address"
          accessibilityLabel="Email"
          value={email}
          onChangeText={setEmail}
        />
        <TextInput
          style={styles.input}
          placeholder="Password"
          placeholderTextColor={theme.muted}
          secureTextEntry
          accessibilityLabel="Password"
          value={password}
          onChangeText={setPassword}
        />
        <Pressable
          style={styles.primary}
          disabled={busy}
          onPress={() => run('in')}
          accessibilityRole="button"
        >
          {busy ? (
            <ActivityIndicator color={theme.surface} />
          ) : (
            <Text style={styles.primaryText}>Sign in</Text>
          )}
        </Pressable>
        <Pressable
          style={styles.secondary}
          disabled={busy}
          onPress={() => run('up')}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>Create account</Text>
        </Pressable>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg, justifyContent: 'center', padding: 24 },
  card: { backgroundColor: theme.surface, borderRadius: theme.radius.card, padding: 28 },
  title: { fontSize: 30, fontWeight: '500', color: theme.ink, lineHeight: 34, marginBottom: 20 },
  error: {
    backgroundColor: theme.accent,
    color: theme.ink,
    borderRadius: 18,
    padding: 12,
    marginBottom: 12,
  },
  input: {
    backgroundColor: theme.bg,
    borderRadius: theme.radius.pill,
    paddingHorizontal: 20,
    paddingVertical: 14,
    marginBottom: 12,
    color: theme.ink,
    minHeight: 48,
  },
  primary: {
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    minHeight: 48,
  },
  primaryText: { color: theme.surface, fontSize: 16, fontWeight: '500' },
  secondary: {
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    marginTop: 8,
    minHeight: 48,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.muted,
  },
  secondaryText: { color: theme.ink, fontSize: 16, fontWeight: '500' },
})
```

Replace `apps/mobile/app/(tabs)/index.tsx` (or `app/index.tsx` if the template has no tabs) with a signed-in placeholder:
```tsx
import { useEffect, useState } from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { supabase } from '../../lib/supabase'
import { theme } from '../../lib/theme'
import type { UserProfile } from '@expense-tally/core'

export default function Home() {
  const [profile, setProfile] = useState<UserProfile | null>(null)

  useEffect(() => {
    supabase
      .from('users')
      .select('*')
      .single()
      .then(({ data }) => setProfile(data))
  }, [])

  return (
    <View style={styles.screen}>
      <Text style={styles.title}>Hello!</Text>
      <View style={styles.card}>
        <Text style={styles.mutedText}>Plan</Text>
        <Text style={styles.value}>{profile?.plan ?? '…'}</Text>
        <Text style={styles.mutedText}>Forwarding alias</Text>
        <Text style={styles.value}>{profile?.inbound_alias ?? '…'}</Text>
      </View>
      <Pressable
        style={styles.signOut}
        onPress={() => supabase.auth.signOut()}
        accessibilityRole="button"
      >
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: theme.bg, padding: 24, paddingTop: 80 },
  title: { fontSize: 30, fontWeight: '500', color: theme.ink, marginBottom: 20 },
  card: { backgroundColor: theme.surface, borderRadius: theme.radius.card, padding: 20 },
  mutedText: { color: theme.muted, fontSize: 13, marginTop: 8 },
  value: { color: theme.ink, fontSize: 17 },
  signOut: {
    marginTop: 24,
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    alignItems: 'center',
    minHeight: 48,
  },
  signOutText: { color: theme.surface, fontSize: 16, fontWeight: '500' },
})
```

- [ ] **Step 4: Verify**

Run: `pnpm --filter mobile typecheck` → clean.
Run: `cd apps/mobile && npx expo export --platform web` (build smoke test without a device) → bundles without errors.
Manual (best-effort; requires simulator or Expo Go): `pnpm --filter mobile start`, sign up a fresh email, expect the home card to show plan `free` and a `u-…` alias. On a physical device, set `EXPO_PUBLIC_SUPABASE_URL` to your machine's LAN IP. Report actual results; if no device/simulator is available, say so explicitly rather than claiming the smoke test passed.

- [ ] **Step 5: Commit (gated)**

Ask the user; only on yes:
```bash
git add apps/mobile
git commit -m "feat(mobile): Expo app with Supabase auth, session gate, theme tokens"
```

---

### Task 12: Full-pipeline verification

**Files:** none created — verification only.

**Interfaces:**
- Consumes: everything above.
- Produces: the Phase 1 exit evidence.

- [ ] **Step 1: Clean-room verify**

Run, in order, reporting each result verbatim:
```bash
pnpm install --frozen-lockfile
supabase db reset          # all 4 migrations apply
supabase test db           # 12/12 pgTAP pass
supabase db advisors       # no errors on public schema
pnpm turbo run typecheck test build
```
Expected: all green. Any failure gets fixed before Phase 1 is called done — no "mostly passing."

- [ ] **Step 2: Phase 1 exit checklist (against the brief §16)**

Confirm and report each:
1. Teardown jobs: N/A in Phase 1 (no live connections exist; triggers + schema ready) — reconciliation lands in Phase 3 per build order.
2. Provider abstraction: `grep -ri "plaid\|mindee\|postmark" apps packages` returns only the `bank_connections.provider` check constraint context in generated types — no adapter code exists yet, no leaks.
3. Plan limits: enforced by DB triggers, proven by pgTAP tests 8–10.
4. Reports workflow: pgTAP test 12 proves no workflow columns.

- [ ] **Step 3: Commit (gated) + wrap-up**

Ask the user whether to commit any remaining changes, then summarize: what was built, test counts, and the two standing blockers (remote credentials for deploying migrations + type generation against production; device smoke test if unavailable).

---

## Deferred (explicitly NOT in this plan)

- **Apple/Google social sign-in** — requires Apple Developer account config; lands with Phase 4 polish (decision to log in decisions.md when implemented).
- **Applying migrations to the remote project** ⛔ blocked on service role key / DB password / account access token. When provided: `supabase link --project-ref pftpqgvapqydlyhvdctp`, `supabase db push`, and add a `gen:types:remote` script.
- Email-confirmation flow (local `enable_confirmations = false` default; production hardening in Phase 4).
- Everything Phase 2+: capture, extraction pipeline, email ingestion, bank adapter, matching, budgets UI, QBO, billing.
