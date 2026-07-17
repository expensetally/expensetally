# Phase 3A: Inbound Email Capture Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A receipt forwarded to a user's `u-xxxx@in.expensetally.com` alias lands as an extracted expense automatically — reusing the Phase 2A pipeline — with every email ending as either a receipt or a visible, explained `inbound_emails` row. Fully simulatable via crafted webhook payloads; real mail needs only DNS + a Postmark account at deploy time.

**Architecture:** Postmark posts an inbound-email JSON webhook to a public Edge Function (`inbound-email`, protected by a shared secret in the URL, running as service_role). A provider-neutral `InboundMailAdapter` normalizes the payload. The function resolves the alias → user, stores the raw payload to the private `inbound-mail` bucket, validates the sender against the user's trusted addresses, and turns each supported attachment/inline image into a `receipts` row (channel `email`) — which the existing insert-trigger enqueues for extraction. Unknown senders quarantine; empty emails bounce; HTML-only emails become a visible failed receipt with a clear message. Nothing is ever silently dropped.

**Tech Stack:** Supabase Edge Function (Deno), `packages/core` (vitest), the live 2A extraction queue, expo-clipboard (mobile settings).

## Global Constraints

- **🚫 NO GIT COMMITS without explicit user permission.**
- **No Docker / no local Supabase.** DB via MCP `apply_migration` (mirror to `supabase/migrations/<server-version>_<name>.sql`); iterate/verify via MCP `execute_sql`; deploy the function via MCP `deploy_edge_function`; simulate via node `fetch`/curl against the deployed URL.
- Project `pftpqgvapqydlyhvdctp`. Anon key in root `.env`. Demo user `demo@expensetally.dev` / `ExpenseTally-Dev1!` (its alias is queryable).
- **Provider name isolation:** `postmark` appears ONLY in the adapter file `supabase/functions/inbound-email/adapters/postmark.ts` (+ env var names). The webhook body and everything else say "inbound mail" / "the adapter".
- **Never lose a receipt** (brief §5): every inbound email produces exactly one `inbound_emails` row whose `status` is `processed` (≥1 receipt made), `quarantined` (untrusted sender), `bounced` (nothing to extract), or `failed` (unresolved alias / internal error). Receipts made are listed in `receipt_ids`.
- Aliases are unguessable (`u-` + 18 hex, Phase 1). Alias resolution and all writes run as service_role (bypasses RLS); the function must scope every write to the resolved `user_id`.
- **Sender validation:** trusted = `users.email` (case-insensitive) ∪ `sender_addresses` rows with `verified_at IS NOT NULL`. Untrusted ⇒ quarantine (no receipts), never silently accept or drop.
- Storage: receipts at `${user_id}/${receiptId}.${ext}` (bucket policy prefix); raw payload at `inbound-mail/${inbound_email_id}.json` (service-role-only bucket). Supported attachment mimes reuse the worker's set: jpeg/png/webp/heic/pdf.
- The shared secret lives in **Vault** as `inbound_webhook_secret` (settable via `execute_sql` in this no-dashboard environment; Edge Function env secrets can't be set via MCP). The function reads it from Vault with its service-role DB access and compares to the request's `?token=`; missing/wrong ⇒ 401. Deploy with `verify_jwt=false` (mail providers can't send a JWT) — the secret IS the auth.
- Money/extraction unchanged — this phase only feeds the existing queue.
- HTML-only rendering to an image is **out of scope** (needs a rasterization service — flag as a decision). HTML-only emails store the HTML and produce a visible failed receipt with a plain-language "enter it manually" message.

---

### Task 1: Core inbound-mail adapter contract + pure helpers (TDD)

**Files:**
- Create: `packages/core/src/inbound-mail.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/src/inbound-mail.test.ts`, `packages/core/src/fixtures/postmark-sample.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces (used by the Edge Function; the adapter itself lives in the function because it decodes base64, but the SHAPE + pure helpers are core-owned and tested here):
  - `type InboundAttachment = { filename: string; mime: string; contentBase64: string; inline: boolean }`
  - `type ParsedInboundMail = { alias: string | null; from: string; subject: string; attachments: InboundAttachment[]; htmlBody?: string; textBody?: string }`
  - `parsePostmarkInbound(payload: unknown): ParsedInboundMail` — pure, defensive
  - `extractAlias(recipient: string, mailDomain: string): string | null` — local-part of the address matching `@<mailDomain>`, lowercased; null if none
  - `isTrustedSender(from: string, trusted: string[]): boolean` — case-insensitive membership
  - `SUPPORTED_RECEIPT_MIMES: Set<string>` and `pickReceiptAttachments(mail: ParsedInboundMail): InboundAttachment[]` — attachments whose mime is supported (inline images included)
  - `INBOUND_MAIL_DOMAIN = 'in.expensetally.com'`

- [ ] **Step 1: Sample fixture**

`packages/core/src/fixtures/postmark-sample.ts` — export a representative Postmark inbound payload object with: `From`, `FromFull.Email`, `OriginalRecipient`, `ToFull`, `Subject`, `HtmlBody`, `TextBody`, and `Attachments` (one image/jpeg with a 1-char base64 `Content`, one application/pdf, and one inline image with a non-empty `ContentID`). Keep base64 values tiny.

- [ ] **Step 2: Write the failing tests**

`packages/core/src/inbound-mail.test.ts`:
```ts
import { describe, it, expect } from 'vitest'
import {
  parsePostmarkInbound,
  extractAlias,
  isTrustedSender,
  pickReceiptAttachments,
  INBOUND_MAIL_DOMAIN,
} from './inbound-mail'
import { postmarkSample } from './fixtures/postmark-sample'

describe('extractAlias', () => {
  it('pulls the lowercased local-part of the matching recipient', () => {
    expect(extractAlias('u-ABC123@in.expensetally.com', INBOUND_MAIL_DOMAIN)).toBe('u-abc123')
  })
  it('ignores addresses on other domains', () => {
    expect(extractAlias('someone@gmail.com', INBOUND_MAIL_DOMAIN)).toBeNull()
  })
  it('returns null on garbage', () => {
    expect(extractAlias('', INBOUND_MAIL_DOMAIN)).toBeNull()
    expect(extractAlias('not-an-email', INBOUND_MAIL_DOMAIN)).toBeNull()
  })
})

describe('isTrustedSender', () => {
  it('is case-insensitive membership', () => {
    expect(isTrustedSender('Boss@Work.com', ['boss@work.com'])).toBe(true)
    expect(isTrustedSender('x@y.com', ['boss@work.com'])).toBe(false)
    expect(isTrustedSender('x@y.com', [])).toBe(false)
  })
})

describe('parsePostmarkInbound', () => {
  it('normalizes the Postmark payload', () => {
    const m = parsePostmarkInbound(postmarkSample)
    expect(m.from).toBe(postmarkSample.FromFull.Email.toLowerCase())
    expect(m.alias).toBe(extractAlias(postmarkSample.OriginalRecipient, INBOUND_MAIL_DOMAIN))
    expect(m.attachments.length).toBe(postmarkSample.Attachments.length)
    expect(m.attachments.some((a) => a.inline)).toBe(true)
    expect(m.htmlBody).toBeTruthy()
  })
  it('tolerates missing fields without throwing', () => {
    const m = parsePostmarkInbound({})
    expect(m.from).toBe('')
    expect(m.alias).toBeNull()
    expect(m.attachments).toEqual([])
  })
})

describe('pickReceiptAttachments', () => {
  it('keeps only supported receipt mimes, including inline images', () => {
    const picked = pickReceiptAttachments(parsePostmarkInbound(postmarkSample))
    expect(picked.every((a) => ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'].includes(a.mime))).toBe(true)
    expect(picked.length).toBeGreaterThan(0)
  })
})
```

- [ ] **Step 3: RED** — `pnpm --filter @expense-tally/core test -- inbound-mail` → module not found.

- [ ] **Step 4: Implement `inbound-mail.ts`** — `parsePostmarkInbound` reads `FromFull.Email` (fallback `From`), lowercases; `OriginalRecipient` (fallback first `ToFull[].Email`) → `extractAlias`; maps `Attachments[]` to `InboundAttachment` (`Name`→filename, `ContentType`→mime lowercased, `Content`→contentBase64, `inline = !!ContentID`); `HtmlBody`/`TextBody` passed through when non-empty. All field reads defensive (optional chaining, `?? ''`, array guards). Add `export * from './inbound-mail'` to index.ts.

- [ ] **Step 5: GREEN** — `pnpm --filter @expense-tally/core test && pnpm --filter @expense-tally/core typecheck` all pass (44 prior + new).

- [ ] **Step 6: Commit (gated)** — `feat(core): inbound-mail adapter contract and pure helpers`

---

### Task 2: DB migration — inbound-email support + quarantine release

**Files:** apply via MCP (`inbound_email_support`), mirror to `supabase/migrations/<version>_inbound_email_support.sql`.

**Interfaces:**
- Consumes: Phase 1 `inbound_emails`, `sender_addresses`, `receipts`.
- Produces: history/quarantine index; a service-role-only `release_quarantined_email(email_id uuid)` marker RPC (records intent + flips status to `processed` sentinel is wrong — see below); owner read of their own inbound_emails already granted (Phase 1). Add owner ability to add a trusted sender.

- [ ] **Step 1: Apply**
```sql
create index if not exists inbound_emails_user_created_idx
  on public.inbound_emails (user_id, created_at desc);
create index if not exists inbound_emails_status_idx
  on public.inbound_emails (status) where status in ('quarantined', 'failed');

-- Let a signed-in user add a trusted sender for their own alias. Verification
-- (confirmation email) is deferred; rows are created verified=now() ONLY for
-- the user's own signup email variants is NOT auto — user explicitly adds.
-- sender_addresses already has owner CRUD from Phase 1; nothing to add there.

-- Quarantine release: mark a quarantined row for reprocessing. The webhook
-- reprocess path re-reads the stored raw payload. We expose a SECURITY DEFINER
-- RPC so the owner can request release without a service key; it only flips
-- their OWN quarantined row to 'processed' intent via a nullable column.
alter table public.inbound_emails
  add column if not exists release_requested_at timestamptz;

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

-- Webhook shared secret in Vault (set/rotated via execute_sql; the function
-- reads it with service-role DB access). Replace the value at apply time with a
-- strong random string; DO NOT commit the real value to the mirror file.
select vault.create_secret('<STRONG_RANDOM_SET_AT_APPLY_TIME>', 'inbound_webhook_secret')
  where not exists (select 1 from vault.secrets where name = 'inbound_webhook_secret');
```
(The actual reprocessing worker that acts on `release_requested_at` is a 3A follow-up; this task only records the request safely. Note it in the report.)

- [ ] **Step 2: Verify** — `execute_sql`: confirm both indexes exist (`select indexname from pg_indexes where tablename='inbound_emails'`), the column exists, and `request_email_release` is `security definer` with `search_path=""` and no anon grant. Run MCP `get_advisors` (security) → fix anything new.

- [ ] **Step 3: Mirror + Commit (gated)** — `feat(db): inbound-email indexes and quarantine-release request`

---

### Task 3: Edge Function `inbound-email` + Postmark adapter, deploy

**Files:**
- Create: `supabase/functions/inbound-email/index.ts`
- Create: `supabase/functions/inbound-email/adapters/postmark.ts` (the ONLY place `postmark` is named)
- Create: `supabase/functions/inbound-email/adapters/types.ts` (mirror of core `ParsedInboundMail`/`InboundAttachment` + `SUPPORTED_RECEIPT_MIMES`, lockstep comment)

**Interfaces:**
- Consumes: platform-injected `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`; the Vault secret `inbound_webhook_secret` (read via a service-role `select decrypted_secret from vault.decrypted_secrets where name='inbound_webhook_secret'`); the live extraction queue; `inbound-mail` + `receipts` buckets.
- Produces: `POST /functions/v1/inbound-email?token=<secret>` → `{ status, inbound_email_id, receipts: n }`. Deployed `verify_jwt=false`.

- [ ] **Step 1: Write the adapter + types** — `postmark.ts` exports `parseInbound(payload): ParsedInboundMail` (same logic as core `parsePostmarkInbound`; the Deno function can't import the workspace pkg, so it's a lockstep copy with a comment pointing at `packages/core/src/inbound-mail.ts`). `types.ts` holds the shared types + `SUPPORTED_RECEIPT_MIMES` + `extFromMime(mime)`.

- [ ] **Step 2: Write the worker** `index.ts` (behavior spec — the implementer writes the full code):
  1. **Auth:** read `?token=`; fetch expected via `supabase.rpc` or a `select` on `vault.decrypted_secrets` (service role) for `inbound_webhook_secret`; constant-time-ish compare; mismatch/missing → `401`.
  2. Parse JSON body → `parseInbound`.
  3. **Store raw first:** generate `inbound_email_id = crypto.randomUUID()`; upload the raw JSON to `inbound-mail/${inbound_email_id}.json`. `raw_ref` = that path.
  4. **Resolve alias:** `select id, email from users where inbound_alias = mail.alias`. If none → insert `inbound_emails { id, user_id: null, alias, from_address, subject, raw_ref, status: 'failed', failure_reason: 'unresolved alias' }` → return `{ status: 'failed' }` (200, so the provider doesn't retry-storm; we recorded it).
  5. **Trusted senders:** `select email from sender_addresses where user_id = uid and verified_at is not null` ∪ `users.email`. If `!isTrustedSender(mail.from, trusted)` → insert `inbound_emails { ..., user_id, status: 'quarantined', failure_reason: 'sender not recognized' }` → return `{ status: 'quarantined' }`.
  6. **Receipts:** `picked = pickReceiptAttachments(mail)`. For each: `receiptId = randomUUID()`; decode base64 → bytes; `storage.upload(`${uid}/${receiptId}.${extFromMime(mime)}`, bytes, { contentType, upsert: true })`; on success `insert receipts { id: receiptId, user_id: uid, storage_path, channel: 'email', inbound_email_id }`. Collect successful ids.
  7. **HTML-only fallback:** if `picked.length === 0` and `mail.htmlBody`: store HTML to `${uid}/${receiptId}.html` and insert a normal `receipts` row `{ channel: 'email', inbound_email_id }`. The insert trigger enqueues it; the extraction worker sees a `.html` path (→ `application/octet-stream`, unsupported) and marks it `failed: unsupported file type` — a visible, explained receipt the user can open and enter manually. This keeps ONE uniform path (no special-casing in the webhook) and satisfies "never lose a receipt". Record receiptId in `receipt_ids`.
  8. **Bounce:** if no receipts and no html → insert `inbound_emails { status: 'bounced', failure_reason: 'no receipt attachment found' }` → return `{ status: 'bounced' }`.
  9. **Success:** insert `inbound_emails { ..., user_id, status: 'processed', receipt_ids }`; fire-and-forget `functions.invoke('extract-receipt', { body: { source: 'inbound-email' } })`; return `{ status: 'processed', receipts: n, inbound_email_id }`.
  10. Wrap the whole thing so an unexpected throw still records an `inbound_emails` `failed` row when possible and returns 200 (avoid provider retry storms) — but log the error.

- [ ] **Step 3: Deploy** — MCP `deploy_edge_function` (name `inbound-email`, `verify_jwt=false`, 3 files). The secret is already in Vault (Task 2). Confirm boot via MCP `get_logs` (edge-function). Record the Vault secret value in the report ONLY as "set via MCP; the controller holds it for the E2E" — do not print it into committed files.

- [ ] **Step 4: Commit (gated)** — `feat(functions): inbound-email webhook with postmark adapter`

---

### Task 4: Mobile — forwarding address card in Settings

**Files:**
- Modify: `apps/mobile/src/app/settings.tsx`
- Run: `cd apps/mobile && pnpm expo install expo-clipboard`

**Interfaces:**
- Consumes: `users.inbound_alias` (already fetched on settings), `INBOUND_MAIL_DOMAIN` from core, theme.
- Produces: a "Forward your receipts" card: the full address `{alias}@in.expensetally.com`, a black-pill "Copy address" button (expo-clipboard), and a one-line plain-spoken explainer ("Forward any receipt email here and it'll show up in your expenses automatically."). Accessibility: copy button labeled; a brief "Copied" confirmation (state toggle).

- [ ] **Verify:** `pnpm --filter mobile typecheck` + `npx expo export --platform web` clean.
- [ ] **Commit (gated)** — `feat(mobile): forwarding-address card in settings`

---

### Task 5: Simulated end-to-end (all lifecycle branches)

**Files:** temp `apps/web/.inbound-e2e.mjs` (deleted after).

**Interfaces:** consumes the deployed function + demo user's alias.

- [ ] **Step 1: Drive every branch** — the script (run from apps/web, env from root `.env`) signs in as demo to read the alias (`select inbound_alias from users`), then POSTs crafted payloads to `…/functions/v1/inbound-email?token=<secret>` (secret from a value the controller sets — see Task 3):
  1. **Trusted sender + jpeg attachment** (From = demo@expensetally.dev, recipient = the alias) → expect `{status:'processed', receipts:1}`; poll the created receipt → `extraction_status='done'` (mock provider), `needs_review=true`.
  2. **Untrusted sender** (From = stranger@nowhere.com) → `{status:'quarantined'}`; no receipt.
  3. **Trusted, text-only, no attachment** → `{status:'bounced'}`.
  4. **Unresolved alias** (recipient = `u-000000000000000000@in.expensetally.com`) → `{status:'failed'}`, user_id null.
  5. **Wrong secret** → HTTP 401.
- [ ] **Step 2: Assert DB state** via MCP `execute_sql`: one `inbound_emails` row per case with the right status; the processed case's receipt is `channel='email'` and links `inbound_email_id`. Then clean up: delete the demo user's test `inbound_emails` + `receipts` rows (MCP), note orphaned storage objects for the purge list. Delete the temp script.
- [ ] **Step 3:** `pnpm turbo run typecheck test build` green; MCP `get_advisors` security clean.
- [ ] **Step 4: Commit (gated) + wrap-up** — summarize: pipeline live + simulated across all branches; what the user must do for REAL mail (create Postmark server, point its inbound webhook at `…/inbound-email?token=<secret>`, set the `INBOUND_WEBHOOK_SECRET` secret, add MX for `in.expensetally.com`); HTML-rendering deferred (decision).

## Deferred (NOT in 3A)
- HTML→image rasterization (needs a rendering service — flag as a paid/infra decision). HTML-only emails currently surface as a visible failed receipt for manual entry.
- Quarantine-release reprocessing worker (the `request_email_release` request is recorded; acting on it is a follow-up) + its UI.
- Sender-address verification flow (confirmation email). Users can add trusted senders; auto-verification is later.
- Real Postmark account + MX/DNS — deploy-time config the user owns.
