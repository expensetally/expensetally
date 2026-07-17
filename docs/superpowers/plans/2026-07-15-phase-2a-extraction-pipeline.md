# Phase 2A: Extraction Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A receipt image dropped into storage becomes an extracted, confidence-scored `receipts` row within seconds — via a pgmq queue, an Edge Function worker, and a swappable `ExtractionProvider` — verifiable end-to-end without any mobile device.

**Architecture:** Client (or any channel) uploads to the `receipts` bucket and inserts a `receipts` row → an insert trigger enqueues to pgmq → the `extract-receipt` Edge Function (kicked immediately by the client, swept every minute by pg_cron via pg_net) drains the queue, runs the configured provider (mock now, Mindee when the API key arrives), and writes `raw_extraction` + `extracted` + `needs_review` inputs back. Expense creation stays with the user (review screen, Phase 2B) — the worker only extracts.

**Tech Stack:** pgmq 1.5 + pg_cron + pg_net + Vault (all confirmed available), Supabase Edge Functions (Deno), packages/core (vitest, zod).

## Global Constraints

- **🚫 NO GIT COMMITS without explicit user permission** — at every commit step, ask first; skip if declined.
- **No Docker, no local Supabase.** All DB changes via MCP `apply_migration` (mirror the SQL to `supabase/migrations/<server-version>_<name>.sql` afterward — get the version from `list_migrations`). Iteration/verification via MCP `execute_sql`. Edge Functions deployed via MCP `deploy_edge_function`.
- Project: `pftpqgvapqydlyhvdctp` (remote dev). Anon key in root `.env`. Demo login: demo@expensetally.dev / ExpenseTally-Dev1!.
- Money as integer minor units; the EF converts provider decimal totals using the same exponent rules as `packages/core/src/money.ts`.
- **Provider names live only in adapters + composition root:** `mindee` appears ONLY under `supabase/functions/extract-receipt/providers/` , in the worker's `pickProvider()` factory, and in env var names. Nothing in `apps/*` or `packages/*` ever names a vendor.
- **Every new DB object needs explicit GRANTs** (default privileges are closed — decisions.md #13). Queue wrapper RPCs must be revoked from anon+authenticated and callable by service_role only.
- Confidence threshold for `needs_review`: **0.7**, defined once per runtime (core: `CONFIDENCE_THRESHOLD` in extraction.ts; EF: same constant in worker — keep values identical).
- Never lose a capture: worker failures leave the pgmq message to reappear after the visibility timeout; a stale-row sweep re-enqueues receipts stuck `pending`/`processing` >10 min. `failed` status is set only on non-retryable errors (unsupported mime, missing object) — always with `raw_extraction.error` explaining why.
- Secrets in env only. The Mindee API key is NOT available yet: `EXTRACTION_PROVIDER` defaults to `mock`; the plan must leave the project working in mock mode.

---

### Task 1: Core extraction contract (TDD)

**Files:**
- Create: `packages/core/src/extraction.ts`
- Modify: `packages/core/src/index.ts` (add `export * from './extraction'`)
- Test: `packages/core/src/extraction.test.ts`

**Interfaces:**
- Consumes: `minorUnitDigits` from `./money` (Task 2 of Phase 1).
- Produces (used by Phase 2B review screen and mirrored by the EF):
  - `CONFIDENCE_THRESHOLD = 0.7`
  - `extractedFieldsSchema` (zod) — the shape stored in `receipts.extracted`
  - `type ExtractedFields = z.infer<typeof extractedFieldsSchema>`
  - `needsReview(fields: ExtractedFields): boolean`
  - `decimalToMinor(decimal: string | number, currency: string): bigint` — provider totals → minor units

- [ ] **Step 1: Write the failing tests**

`packages/core/src/extraction.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import {
  extractedFieldsSchema,
  needsReview,
  decimalToMinor,
  CONFIDENCE_THRESHOLD,
} from './extraction'

const goodFields = {
  merchant: { value: 'Blue Bottle', confidence: 0.98 },
  date: { value: '2026-07-14', confidence: 0.95 },
  total_minor: { value: 1234, confidence: 0.99 },
  currency: { value: 'USD', confidence: 0.9 },
}

describe('extractedFieldsSchema', () => {
  it('accepts a complete extraction with confidences', () => {
    const r = extractedFieldsSchema.parse({
      ...goodFields,
      tax_minor: { value: 100, confidence: 0.8 },
      line_items: [{ description: 'Latte', amount_minor: 550 }],
    })
    expect(r.merchant?.value).toBe('Blue Bottle')
  })
  it('accepts partial extractions (all fields optional)', () => {
    expect(() => extractedFieldsSchema.parse({})).not.toThrow()
  })
  it('rejects confidences outside 0..1', () => {
    expect(() =>
      extractedFieldsSchema.parse({ merchant: { value: 'X', confidence: 1.2 } })
    ).toThrow()
  })
})

describe('needsReview', () => {
  it('is false when merchant, total, and date are all confident', () => {
    expect(needsReview(extractedFieldsSchema.parse(goodFields))).toBe(false)
  })
  it('is true when any critical field is below the threshold', () => {
    const low = { ...goodFields, merchant: { value: 'Blur', confidence: 0.5 } }
    expect(needsReview(extractedFieldsSchema.parse(low))).toBe(true)
  })
  it('is true when a critical field is missing entirely', () => {
    const { date: _date, ...missingDate } = goodFields
    expect(needsReview(extractedFieldsSchema.parse(missingDate))).toBe(true)
  })
  it('threshold is exactly 0.7 (EF mirrors this constant)', () => {
    expect(CONFIDENCE_THRESHOLD).toBe(0.7)
    const edge = { ...goodFields, total_minor: { value: 1, confidence: 0.7 } }
    expect(needsReview(extractedFieldsSchema.parse(edge))).toBe(false)
  })
})

describe('decimalToMinor', () => {
  it('converts provider decimals per currency exponent', () => {
    expect(decimalToMinor('12.34', 'USD')).toBe(1234n)
    expect(decimalToMinor(12.34, 'USD')).toBe(1234n)
    expect(decimalToMinor('1200', 'JPY')).toBe(1200n)
    expect(decimalToMinor('1.234', 'BHD')).toBe(1234n)
  })
  it('rounds half-up on float noise', () => {
    expect(decimalToMinor(12.345, 'USD')).toBe(1235n)
    expect(decimalToMinor(12.344999, 'USD')).toBe(1234n)
  })
  it('throws on non-numeric input', () => {
    expect(() => decimalToMinor('abc', 'USD')).toThrow()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @expense-tally/core test -- extraction`
Expected: FAIL — `Cannot find module './extraction'`.

- [ ] **Step 3: Implement**

`packages/core/src/extraction.ts`:
```ts
import { z } from 'zod'
import { minorUnitDigits, MoneyParseError } from './money'

export const CONFIDENCE_THRESHOLD = 0.7

const confident = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value, confidence: z.number().min(0).max(1) })

export const extractedFieldsSchema = z.object({
  merchant: confident(z.string()).optional(),
  date: confident(z.string()).optional(),
  total_minor: confident(z.number().int()).optional(),
  tax_minor: confident(z.number().int()).optional(),
  currency: confident(z.string().length(3)).optional(),
  line_items: z
    .array(z.object({ description: z.string(), amount_minor: z.number().int() }))
    .optional(),
})
export type ExtractedFields = z.infer<typeof extractedFieldsSchema>

const CRITICAL = ['merchant', 'total_minor', 'date'] as const

export function needsReview(fields: ExtractedFields): boolean {
  return CRITICAL.some((key) => {
    const f = fields[key]
    return !f || f.confidence < CONFIDENCE_THRESHOLD
  })
}

export function decimalToMinor(decimal: string | number, currency: string): bigint {
  const n = typeof decimal === 'number' ? decimal : Number(decimal)
  if (!Number.isFinite(n)) throw new MoneyParseError(`Not a numeric amount: "${decimal}"`)
  const digits = minorUnitDigits(currency)
  // scale in float only to find the nearest integer, then hand to BigInt —
  // provider decimals are small (receipt totals), far inside float precision
  return BigInt(Math.round(n * 10 ** digits))
}
```

Add to `packages/core/src/index.ts`:
```ts
export * from './extraction'
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @expense-tally/core test && pnpm --filter @expense-tally/core typecheck`
Expected: all suites PASS (20 prior + new), typecheck clean.

- [ ] **Step 5: Commit (gated)**

Ask the user; only on yes:
```bash
git add packages/core
git commit -m "feat(core): extraction contract — fields schema, needs_review, decimalToMinor"
```

---

### Task 2: Core merchant normalization + rule matching (TDD)

**Files:**
- Create: `packages/core/src/merchants.ts`
- Modify: `packages/core/src/index.ts` (add `export * from './merchants'`)
- Test: `packages/core/src/merchants.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces (used by Phase 2B review screen and Phase 3 matching):
  - `normalizeMerchant(raw: string): string` — canonical key for `merchant_rules.merchant_normalized`
  - `findMerchantRule(rules: Array<{ merchant_normalized: string; category_id: string }>, merchant: string): string | null` — returns category_id or null

- [ ] **Step 1: Write the failing tests**

`packages/core/src/merchants.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import { normalizeMerchant, findMerchantRule } from './merchants'

describe('normalizeMerchant', () => {
  it('lowercases, trims, collapses whitespace', () => {
    expect(normalizeMerchant('  Blue   Bottle  ')).toBe('blue bottle')
  })
  it('strips store numbers, punctuation, and payment-processor noise', () => {
    expect(normalizeMerchant('STARBUCKS #4321')).toBe('starbucks')
    expect(normalizeMerchant("McDonald's F1234")).toBe('mcdonalds')
    expect(normalizeMerchant('SQ *BLUE BOTTLE COFFEE')).toBe('blue bottle coffee')
    expect(normalizeMerchant('TST* JOES DINER 042')).toBe('joes diner')
  })
  it('keeps meaningful digits inside names', () => {
    expect(normalizeMerchant('7-Eleven')).toBe('7-eleven')
  })
  it('returns empty string for empty/whitespace input', () => {
    expect(normalizeMerchant('   ')).toBe('')
  })
})

describe('findMerchantRule', () => {
  const rules = [
    { merchant_normalized: 'starbucks', category_id: 'cat-meals' },
    { merchant_normalized: 'blue bottle coffee', category_id: 'cat-coffee' },
  ]
  it('matches on normalized equality', () => {
    expect(findMerchantRule(rules, 'STARBUCKS #4321')).toBe('cat-meals')
  })
  it('returns null when no rule matches', () => {
    expect(findMerchantRule(rules, 'Delta Airlines')).toBeNull()
  })
  it('returns null for empty merchant', () => {
    expect(findMerchantRule(rules, '')).toBeNull()
  })
})
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @expense-tally/core test -- merchants`
Expected: FAIL — `Cannot find module './merchants'`.

- [ ] **Step 3: Implement**

`packages/core/src/merchants.ts`:
```ts
// Canonicalizes merchant strings for merchant_rules lookups. The goal is a
// stable key across receipts and bank feeds, not perfect cleaning.
const PROCESSOR_PREFIX = /^(sq|tst|py|pp|sp|gpay)\s*\*\s*/i
const STORE_SUFFIX = /\s+(#\d+|f\d+|\d{2,})\s*$/i

export function normalizeMerchant(raw: string): string {
  let s = raw.trim().toLowerCase()
  s = s.replace(PROCESSOR_PREFIX, '')
  s = s.replace(STORE_SUFFIX, '')
  s = s.replace(/['’.]/g, '')
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

export function findMerchantRule(
  rules: Array<{ merchant_normalized: string; category_id: string }>,
  merchant: string
): string | null {
  const key = normalizeMerchant(merchant)
  if (!key) return null
  return rules.find((r) => r.merchant_normalized === key)?.category_id ?? null
}
```

Add to `packages/core/src/index.ts`:
```ts
export * from './merchants'
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @expense-tally/core test && pnpm --filter @expense-tally/core typecheck`
Expected: PASS, clean.

- [ ] **Step 5: Commit (gated)** — `feat(core): merchant normalization and rule matching`

---

### Task 3: Queue migration — pgmq, enqueue trigger, worker RPCs, cron sweep

**Files:**
- Apply via MCP `apply_migration` (name: `extraction_queue`), then mirror to `supabase/migrations/<version>_extraction_queue.sql`

**Interfaces:**
- Consumes: Phase 1 `receipts` table.
- Produces: pgmq queue `extraction`; service-role-only RPCs the EF calls: `queue_read_extraction(batch int) → setof pgmq.message_record`, `queue_archive_extraction(msg_id bigint) → boolean`; cron jobs `extraction-sweep` (every minute) and `extraction-requeue-stale` (every 10 min); Vault secrets `edge_worker_url`, `edge_anon_key`.

- [ ] **Step 1: Apply the migration (MCP `apply_migration`, name `extraction_queue`)**

```sql
create extension if not exists pgmq;
create extension if not exists pg_net with schema extensions;
create extension if not exists pg_cron;

select pgmq.create('extraction');

-- Enqueue on receipt insert. Any capture channel that inserts a receipts row
-- gets extraction automatically.
create or replace function public.enqueue_extraction()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform pgmq.send(
    'extraction',
    jsonb_build_object(
      'receipt_id', new.id,
      'user_id', new.user_id,
      'storage_path', new.storage_path
    )
  );
  return new;
end;
$$;
revoke execute on function public.enqueue_extraction() from public, anon, authenticated;

create trigger receipts_enqueue_extraction
  after insert on public.receipts
  for each row execute function public.enqueue_extraction();

-- Worker RPCs: the Edge Function talks to pgmq through these (service_role only).
create or replace function public.queue_read_extraction(batch integer default 5)
returns setof pgmq.message_record
language sql
security definer
set search_path = ''
as $$
  select * from pgmq.read('extraction', 60, batch);
$$;

create or replace function public.queue_archive_extraction(msg_id bigint)
returns boolean
language sql
security definer
set search_path = ''
as $$
  select pgmq.archive('extraction', msg_id);
$$;

revoke execute on function public.queue_read_extraction(integer) from public, anon, authenticated;
revoke execute on function public.queue_archive_extraction(bigint) from public, anon, authenticated;
grant execute on function public.queue_read_extraction(integer) to service_role;
grant execute on function public.queue_archive_extraction(bigint) to service_role;

-- Vault entries the cron jobs read (idempotent inserts).
select vault.create_secret('https://pftpqgvapqydlyhvdctp.supabase.co/functions/v1/extract-receipt', 'edge_worker_url')
  where not exists (select 1 from vault.secrets where name = 'edge_worker_url');
select vault.create_secret(
  (select 'REPLACED_AT_APPLY_TIME'),
  'edge_anon_key')
  where not exists (select 1 from vault.secrets where name = 'edge_anon_key');

-- Sweep: kick the worker every minute so email/offline captures drain even
-- with no client online. The worker is idempotent; extra kicks are no-ops.
select cron.schedule(
  'extraction-sweep',
  '* * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'edge_worker_url'),
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'edge_anon_key')
    ),
    body := jsonb_build_object('source', 'cron')
  );
  $$
);

-- Re-enqueue receipts stuck without a live message (lost enqueue, crashed
-- worker past retention). Never lose a capture.
select cron.schedule(
  'extraction-requeue-stale',
  '*/10 * * * *',
  $$
  select pgmq.send('extraction', jsonb_build_object(
    'receipt_id', r.id, 'user_id', r.user_id, 'storage_path', r.storage_path))
  from public.receipts r
  where r.extraction_status in ('pending', 'processing')
    and r.updated_at < now() - interval '10 minutes'
    and not exists (
      select 1 from pgmq.q_extraction m
      where (m.message->>'receipt_id')::uuid = r.id
    );
  $$
);
```

**IMPORTANT — before applying:** replace `REPLACED_AT_APPLY_TIME` with the anon key from the root `.env` (`SUPABASE_ANON_KEY`). The anon key is a client-public value; storing it in Vault for cron is acceptable. Do NOT put the service role key in the cron path — the worker authenticates callers as "any valid JWT" and does its own privileged work with its own env.

- [ ] **Step 2: Verify wiring (MCP `execute_sql`)**

```sql
begin;
insert into auth.users (id, email) values ('00000000-0000-4000-8000-0000000000e2', 'q@test.local');
insert into public.receipts (user_id, storage_path, channel)
  values ('00000000-0000-4000-8000-0000000000e2', '00000000-0000-4000-8000-0000000000e2/test.jpg', 'photo');
select (select count(*) from pgmq.q_extraction) as queued;  -- expect 1
rollback;
```
Also: `select jobname from cron.job order by jobname;` → `extraction-requeue-stale`, `extraction-sweep`.
Run MCP `get_advisors` (security) — fix anything it flags on the new functions.

- [ ] **Step 3: Mirror to repo**

Get the server version from `list_migrations`; write the exact applied SQL (with a `-- anon key lives in Vault, inserted at apply time` comment replacing the literal) to `supabase/migrations/<version>_extraction_queue.sql`.

- [ ] **Step 4: Commit (gated)** — `feat(db): extraction queue — pgmq, enqueue trigger, worker RPCs, cron sweep`

---

### Task 4: Edge Function — extract-receipt worker + providers

**Files:**
- Create: `supabase/functions/extract-receipt/index.ts`
- Create: `supabase/functions/extract-receipt/providers/types.ts`
- Create: `supabase/functions/extract-receipt/providers/mock.ts`
- Create: `supabase/functions/extract-receipt/providers/mindee.ts`
- Create: `supabase/functions/extract-receipt/money.ts` (tiny local copy — Deno runtime can't import the pnpm workspace package; keep in lockstep with core, noted in both files)

**Interfaces:**
- Consumes: Task 3 RPCs; `receipts` table; `receipts` storage bucket; env `EXTRACTION_PROVIDER` (`mock` | `mindee`), `MINDEE_API_KEY` (optional until provided), plus platform-provided `SUPABASE_URL` / `SUPABASE_SERVICE_ROLE_KEY`.
- Produces: POST endpoint at `/functions/v1/extract-receipt` (any valid JWT may kick it); writes `extraction_status`, `extraction_provider`, `raw_extraction`, `extracted` on receipts. Response: `{ processed: n, failed: n, remaining: n }`.

- [ ] **Step 1: Write the provider contract**

`supabase/functions/extract-receipt/providers/types.ts`:
```ts
export type Confident<T> = { value: T; confidence: number }

// Mirrors packages/core/src/extraction.ts (extractedFieldsSchema) — keep in lockstep.
export type ExtractedFields = {
  merchant?: Confident<string>
  date?: Confident<string>
  total_minor?: Confident<number>
  tax_minor?: Confident<number>
  currency?: Confident<string>
  line_items?: Array<{ description: string; amount_minor: number }>
}

export interface ExtractionProvider {
  readonly name: string
  extract(bytes: Uint8Array, mime: string): Promise<{ fields: ExtractedFields; raw: unknown }>
}

export const CONFIDENCE_THRESHOLD = 0.7 // mirrors packages/core/src/extraction.ts

export function needsReview(fields: ExtractedFields): boolean {
  return (['merchant', 'total_minor', 'date'] as const).some((key) => {
    const f = fields[key]
    return !f || f.confidence < CONFIDENCE_THRESHOLD
  })
}
```

`supabase/functions/extract-receipt/money.ts`:
```ts
// Local copy of the exponent logic in packages/core/src/money.ts — the Deno
// runtime cannot import the pnpm workspace package. Keep in lockstep.
const ZERO_DIGIT = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'XOF', 'XAF'])
const THREE_DIGIT = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND', 'IQD', 'LYD'])

export function minorUnitDigits(currency: string): number {
  const c = currency.toUpperCase()
  if (ZERO_DIGIT.has(c)) return 0
  if (THREE_DIGIT.has(c)) return 3
  return 2
}

export function decimalToMinor(decimal: number, currency: string): number {
  return Math.round(decimal * 10 ** minorUnitDigits(currency))
}
```

- [ ] **Step 2: Mock provider**

`supabase/functions/extract-receipt/providers/mock.ts`:
```ts
import type { ExtractionProvider } from './types.ts'

// Deterministic low-confidence output: exercises the full pipeline and always
// lands in needs_review, which is exactly right while no real provider is wired.
export const mockProvider: ExtractionProvider = {
  name: 'mock',
  extract(bytes, mime) {
    return Promise.resolve({
      fields: {
        merchant: { value: 'Unknown merchant', confidence: 0.2 },
        date: { value: new Date().toISOString().slice(0, 10), confidence: 0.2 },
        total_minor: { value: 0, confidence: 0.1 },
        currency: { value: 'USD', confidence: 0.5 },
      },
      raw: { provider: 'mock', bytes: bytes.length, mime },
    })
  },
}
```

- [ ] **Step 3: Mindee adapter (inactive until MINDEE_API_KEY is set)**

`supabase/functions/extract-receipt/providers/mindee.ts`:
```ts
import type { Confident, ExtractedFields, ExtractionProvider } from './types.ts'
import { decimalToMinor } from '../money.ts'

const ENDPOINT = 'https://api.mindee.net/v1/products/mindee/expense_receipts/v5/predict'

type MindeeField = { value?: unknown; confidence?: number } | undefined

function conf<T>(f: MindeeField, map: (v: unknown) => T | null): Confident<T> | undefined {
  if (!f || f.value == null) return undefined
  const value = map(f.value)
  if (value == null) return undefined
  return { value, confidence: typeof f.confidence === 'number' ? f.confidence : 0 }
}

export function makeMindeeProvider(apiKey: string): ExtractionProvider {
  return {
    name: 'mindee',
    async extract(bytes, mime) {
      const form = new FormData()
      form.append('document', new Blob([bytes], { type: mime }), 'receipt')
      const res = await fetch(ENDPOINT, {
        method: 'POST',
        headers: { Authorization: `Token ${apiKey}` },
        body: form,
      })
      if (!res.ok) {
        throw new Error(`extraction provider HTTP ${res.status}: ${await res.text()}`)
      }
      const raw = await res.json()
      const p = raw?.document?.inference?.prediction ?? {}
      const currency = conf(p.locale && { value: p.locale.currency, confidence: p.locale.confidence }, (v) =>
        typeof v === 'string' ? v : null
      )
      const cur = currency?.value ?? 'USD'
      const fields: ExtractedFields = {
        merchant: conf(p.supplier_name, (v) => (typeof v === 'string' ? v : null)),
        date: conf(p.date, (v) => (typeof v === 'string' ? v : null)),
        total_minor: conf(p.total_amount, (v) =>
          typeof v === 'number' ? decimalToMinor(v, cur) : null
        ),
        tax_minor: conf(p.total_tax, (v) =>
          typeof v === 'number' ? decimalToMinor(v, cur) : null
        ),
        currency,
        line_items: Array.isArray(p.line_items)
          ? p.line_items
              .filter((li: { description?: unknown; total_amount?: unknown }) =>
                typeof li?.description === 'string' && typeof li?.total_amount === 'number')
              .map((li: { description: string; total_amount: number }) => ({
                description: li.description,
                amount_minor: decimalToMinor(li.total_amount, cur),
              }))
          : undefined,
      }
      return { fields, raw }
    },
  }
}
```

- [ ] **Step 4: The worker**

`supabase/functions/extract-receipt/index.ts`:
```ts
import { createClient } from 'npm:@supabase/supabase-js@2'
import { needsReview, type ExtractionProvider } from './providers/types.ts'
import { mockProvider } from './providers/mock.ts'
import { makeMindeeProvider } from './providers/mindee.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

function pickProvider(): ExtractionProvider {
  const which = Deno.env.get('EXTRACTION_PROVIDER') ?? 'mock'
  if (which === 'mindee') {
    const key = Deno.env.get('MINDEE_API_KEY')
    if (key) return makeMindeeProvider(key)
    console.warn('EXTRACTION_PROVIDER=mindee but MINDEE_API_KEY missing — using mock')
  }
  return mockProvider
}

const SUPPORTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])

function mimeFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  return (
    { jpg: 'image/jpeg', jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp', heic: 'image/heic', pdf: 'application/pdf' }[ext] ?? 'application/octet-stream'
  )
}

async function processOne(msg: { msg_id: number; message: { receipt_id: string; storage_path: string } }, provider: ExtractionProvider): Promise<'ok' | 'failed'> {
  const { receipt_id, storage_path } = msg.message
  const mark = (patch: Record<string, unknown>) =>
    supabase.from('receipts').update(patch).eq('id', receipt_id)

  await mark({ extraction_status: 'processing' })

  const mime = mimeFromPath(storage_path)
  if (!SUPPORTED.has(mime)) {
    // Non-retryable: record why, keep the original, archive the message.
    await mark({
      extraction_status: 'failed',
      extraction_provider: provider.name,
      raw_extraction: { error: `unsupported file type: ${mime}` },
    })
    await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
    return 'failed'
  }

  const { data: blob, error: dlError } = await supabase.storage.from('receipts').download(storage_path)
  if (dlError || !blob) {
    await mark({
      extraction_status: 'failed',
      extraction_provider: provider.name,
      raw_extraction: { error: `object not found: ${storage_path}` },
    })
    await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
    return 'failed'
  }

  // Provider errors are retryable: throw WITHOUT archiving — the message
  // reappears after the visibility timeout, status returns via stale sweep.
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const { fields, raw } = await provider.extract(bytes, mime)

  await mark({
    extraction_status: 'done',
    extraction_provider: provider.name,
    raw_extraction: raw,
    extracted: { ...fields, needs_review: needsReview(fields) },
  })
  await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
  return 'ok'
}

Deno.serve(async (_req) => {
  const provider = pickProvider()
  let processed = 0
  let failed = 0

  const { data: batch, error } = await supabase.rpc('queue_read_extraction', { batch: 5 })
  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  for (const msg of batch ?? []) {
    try {
      const outcome = await processOne(msg, provider)
      outcome === 'ok' ? processed++ : failed++
    } catch (e) {
      // retryable — leave the message for the next visibility window
      console.error(`receipt ${msg.message?.receipt_id}: ${e instanceof Error ? e.message : e}`)
      failed++
    }
  }

  const { count } = await supabase
    .from('receipts')
    .select('id', { count: 'exact', head: true })
    .eq('extraction_status', 'pending')

  return Response.json({ processed, failed, remaining: count ?? 0 })
})
```

- [ ] **Step 5: Deploy via MCP**

Deploy with MCP `deploy_edge_function` (name `extract-receipt`, all five files). Default JWT verification stays ON (the cron sweep sends the anon-key bearer; clients send their user JWT).
Then via MCP `get_logs` (edge-function) confirm boot without errors.
**Secrets note for the user:** `EXTRACTION_PROVIDER` defaults to mock; when a Mindee key exists, set `EXTRACTION_PROVIDER=mindee` + `MINDEE_API_KEY=<key>` in Dashboard → Edge Functions → Secrets. No redeploy needed.

- [ ] **Step 6: Commit (gated)** — `feat(functions): extract-receipt worker with mock + vendor providers`

---

### Task 5: End-to-end pipeline verification (no device needed)

**Files:**
- Create: `%TEMP%\et-e2e.mjs` (throwaway — delete after; NOT in the repo)

**Interfaces:**
- Consumes: everything above + demo user + anon key from root `.env`.
- Produces: the Phase 2A exit evidence.

- [ ] **Step 1: Write and run the E2E script**

`%TEMP%\et-e2e.mjs` (run with `node`, deps via `npm i @supabase/supabase-js` in a temp dir, or reuse the repo's node_modules by running from repo root):
```js
import { createClient } from '@supabase/supabase-js'

const supabase = createClient(
  'https://pftpqgvapqydlyhvdctp.supabase.co',
  process.env.SUPABASE_ANON_KEY // from root .env — do not hardcode
)

const { data: auth, error: authErr } = await supabase.auth.signInWithPassword({
  email: 'demo@expensetally.dev',
  password: 'ExpenseTally-Dev1!',
})
if (authErr) throw authErr
const uid = auth.user.id

// tiny valid 1x1 JPEG
const jpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQEAAAAAAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8UHRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AVN//2Q==',
  'base64'
)

const receiptId = crypto.randomUUID()
const path = `${uid}/${receiptId}.jpg`

const { error: upErr } = await supabase.storage.from('receipts').upload(path, jpeg, { contentType: 'image/jpeg' })
if (upErr) throw upErr
console.log('uploaded', path)

const { error: insErr } = await supabase.from('receipts').insert({
  id: receiptId, user_id: uid, storage_path: path, channel: 'photo',
})
if (insErr) throw insErr
console.log('receipt row inserted (trigger enqueued)')

const { data: kick, error: kickErr } = await supabase.functions.invoke('extract-receipt', { body: { source: 'e2e' } })
if (kickErr) throw kickErr
console.log('worker kicked:', kick)

for (let i = 0; i < 15; i++) {
  await new Promise((r) => setTimeout(r, 2000))
  const { data: row } = await supabase.from('receipts').select('extraction_status, extraction_provider, extracted').eq('id', receiptId).single()
  console.log(`poll ${i}: ${row.extraction_status}`)
  if (row.extraction_status === 'done') {
    if (row.extraction_provider !== 'mock') throw new Error('expected mock provider')
    if (row.extracted?.needs_review !== true) throw new Error('mock output must need review')
    if (!row.extracted?.merchant) throw new Error('extracted fields missing')
    console.log('E2E PASS:', JSON.stringify(row.extracted))
    process.exit(0)
  }
  if (row.extraction_status === 'failed') throw new Error('extraction failed')
}
throw new Error('timed out waiting for extraction')
```

Run: `cd "C:\Projects\Expense Tally" && set -a && . ./.env && node %TEMP%\et-e2e.mjs` (Git Bash: `export $(grep -v '^#' .env | xargs)` first).
Expected: `E2E PASS` with extracted mock fields within ~10s of the kick.

- [ ] **Step 2: Verify the queue drained and cron is alive (MCP `execute_sql`)**

```sql
select
  (select count(*) from pgmq.q_extraction) as live_messages,           -- expect 0
  (select count(*) from pgmq.a_extraction) as archived,                -- expect >= 1
  (select count(*) from cron.job_run_details
     where status = 'succeeded' and start_time > now() - interval '5 minutes') as recent_cron_runs;  -- expect >= 1
```
Also MCP `get_logs` (edge-function): the E2E kick and at least one cron kick, no unhandled errors.
Then delete the E2E receipt fixture row + storage object (MCP `execute_sql` delete + storage remove via script), and delete `%TEMP%\et-e2e.mjs`.

- [ ] **Step 3: Advisors + full local pipeline**

MCP `get_advisors` security → 0 errors. `pnpm turbo run typecheck test build` → all green (core suite grew; apps untouched).

- [ ] **Step 4: Commit (gated) + wrap-up**

Ask about committing; summarize: pipeline live in mock mode, what's needed to flip to the real vendor (one secret + one env var), and that Phase 2B (mobile capture UX) is next.

---

## Deferred (explicitly NOT in this plan)

- Mobile capture UI, review screen, manual entry, offline queue — **Phase 2B plan**.
- Real vendor extraction — blocked on MINDEE_API_KEY from the user (mock keeps everything demonstrable).
- Inbound email + web upload channels — Phase 3 (they reuse this exact pipeline: insert receipts row → done).
- Auto-categorization beyond merchant_rules — review-screen suggestion logic lands in 2B; model-assisted categorization is a later decision.
