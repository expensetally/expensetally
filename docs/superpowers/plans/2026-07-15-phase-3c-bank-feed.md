# Phase 3C: Bank Feed — Provider Abstraction, Import, Matching Wire, Teardown Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox (`- [ ]`) steps.

**Goal:** Connect a bank via a provider-neutral abstraction (Plaid adapter, sandbox), import transactions, wire the 3B matcher so transactions attach to their receipts (auto-merge or propose), and — the §16 priority — guarantee no orphaned provider connection ever bills us via idempotent teardown + a reconciliation job. The entire backend is end-to-end tested against the Plaid sandbox API (no browser/device); only the interactive mobile Link click-through is device-dependent.

**Architecture:**
- `packages/core` owns the `BankProvider` interface + neutral types + a transaction→`Matchable` mapper. Zero provider names.
- The Plaid adapter lives ONLY in `supabase/functions/_shared/plaid.ts`; `plaid` is named nowhere else. Creds + per-connection access tokens live in **Vault** (read via service-role-only RPCs).
- Edge Functions: `bank-link` (authenticated: create_link_token / exchange / disconnect), `bank-sync` (service-role: import transactions + run matcher), `bank-reconcile` (service-role cron: the teardown engine).
- **Teardown split:** cheap DB triggers/handlers only MARK a connection `pending_removal` (+ reason); the external `/item/remove` call is done by `bank-reconcile` (idempotent, logged). Nothing calls Plaid from a Postgres trigger.
- Matching per decision #1 (attach-at-import): auto ≥0.85 attaches the transaction to the receipt-expense (`origin='matched'`); propose ≥0.55 creates a transaction-origin expense + a `match_proposals` row; none creates an unmatched transaction-origin expense.

**Tech Stack:** Plaid sandbox REST (fetch), Supabase Edge Functions (Deno) + Vault + pg_cron, `@expense-tally/core` (types + 3B matcher, lockstep-copied into `bank-sync`), the live `bank_connections`/`transactions`/`expenses`/`match_proposals` tables.

## Global Constraints
- **🚫 NO GIT COMMITS without explicit user permission.** No Docker — MCP for all DB/EF work; mirror migrations to `supabase/migrations/`.
- **SANDBOX ONLY.** Base URL `https://sandbox.plaid.com`. The trial cap on production Items is a lifetime limit — never touch production. Creds in Vault (`plaid_client_id`/`plaid_secret`/`plaid_env`); raw values also in gitignored `.superpowers/sdd/plaid-sandbox.env` for the E2E.
- **Provider isolation:** `plaid` appears ONLY in `supabase/functions/_shared/plaid.ts` (+ Vault key names + this plan). Core types, mobile, `bank-sync`/`bank-reconcile` domain logic, and DB use provider-neutral language (`bank_connections.provider` is a data value, fine).
- **Access tokens never reach the client.** Stored in Vault, referenced by `bank_connections.vault_secret_id`. The mobile client only ever sees a link_token and connection metadata/status.
- **Bank credentials never touch our servers** — only Plaid Link handles them (§14). We store only the exchanged access_token.
- **Teardown is mandatory + idempotent** (§16 #1): every disconnect / downgrade / inactivity path marks `pending_removal`; `bank-reconcile` calls `removeConnection` and marks `removed`, logging `bank_connection_events`. Re-running is safe. **Never leave a connection alive at the provider without a live row justifying it.**
- Money as bigint minor units; Plaid amounts are decimal dollars → convert with the same exponent logic (lockstep money copy). Plaid amount sign: Plaid positive = money out (debit); normalize so an expense amount_minor is positive for spend.
- Plan gating server-side: free = 1 connection (Phase 1 trigger blocks a 2nd insert); free = daily refresh, premium = frequent (bank-sync respects a per-plan due-interval).
- Verify: vitest (core), sandbox E2E via node scripts (controller-run, cleaned up), MCP advisors clean. Mobile via typecheck + expo export (interactive Link NOT device-tested — state so).

---

### Task 1: Core BankProvider interface + neutral types + transaction mapper (TDD where logic exists)

**Files:** Create `packages/core/src/bank.ts`, `packages/core/src/bank.test.ts`; modify `index.ts`.

**Interfaces (provider-neutral):**
```ts
export interface LinkSession { linkToken: string; expiration?: string }
export interface Connection { providerItemId: string; institutionId?: string; institutionName?: string; accessTokenRef: string }
export interface ProviderTransaction {
  providerTransactionId: string; amountMinor: bigint; currency: string
  merchantName: string; description?: string; postedOn: string; pending: boolean; raw: unknown
}
export type ConnectionStatus = 'active' | 'error' | 'removed'
export interface BankProvider {
  createLinkSession(userId: string): Promise<LinkSession>
  exchangePublicToken(publicToken: string): Promise<Connection>
  fetchTransactions(connection: { accessToken: string; cursor?: string }): Promise<{ transactions: ProviderTransaction[]; cursor: string; hasMore: boolean }>
  removeConnection(accessToken: string): Promise<void>
  getConnectionStatus(accessToken: string): Promise<ConnectionStatus>
}
```
- Pure helper to TEST here: `transactionToMatchable(t: { merchant_name: string; amount_minor: number; currency: string; posted_on: string }): Matchable` and `plaidAmountToMinor(amount: number, currency: string): bigint` (decimal→minor; the sign convention doc lives with it). Also `dueForSync(plan: 'free'|'premium', lastSyncedAt: string | null, now: string): boolean` (free ≥24h, premium ≥1h) — pure, tested with passed-in `now`.

- [ ] TDD the pure helpers (amount conversion incl. JPY/BHD, matchable mapping, dueForSync boundaries at 1h/24h). Interface types have no runtime to test. Export from index. Full suite + typecheck green. Commit (gated).

---

### Task 2: DB migration — cursor, creds/secret RPCs, downgrade trigger, teardown scaffolding

**Files:** apply via MCP (`bank_feed_support`), mirror to `supabase/migrations/`.

- [ ] **Apply:**
```sql
alter table public.bank_connections add column if not exists sync_cursor text;

-- service-role-only: return the Plaid API creds (values needed by the adapter).
create or replace function public.get_provider_creds()
returns table(client_id text, secret text, env text)
language sql security definer set search_path = '' as $$
  select
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_client_id'),
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_secret'),
    (select decrypted_secret from vault.decrypted_secrets where name='plaid_env');
$$;
revoke execute on function public.get_provider_creds() from public, anon, authenticated;
grant execute on function public.get_provider_creds() to service_role;

-- service-role-only: store/read a per-connection access token in Vault.
create or replace function public.store_connection_secret(secret_value text, secret_name text)
returns uuid language sql security definer set search_path = '' as $$
  select vault.create_secret(secret_value, secret_name);
$$;
create or replace function public.get_connection_secret(secret_id uuid)
returns text language sql security definer set search_path = '' as $$
  select decrypted_secret from vault.decrypted_secrets where id = secret_id;
$$;
revoke execute on function public.store_connection_secret(text,text) from public, anon, authenticated;
revoke execute on function public.get_connection_secret(uuid) from public, anon, authenticated;
grant execute on function public.store_connection_secret(text,text) to service_role;
grant execute on function public.get_connection_secret(uuid) to service_role;

-- Downgrade → mark excess connections pending_removal (keep the oldest active one).
create or replace function public.mark_excess_connections_on_downgrade()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.plan = 'free' and old.plan = 'premium' then
    update public.bank_connections
      set status = 'pending_removal', removal_reason = 'downgrade'
      where user_id = new.id and status = 'active'
        and id <> (
          select id from public.bank_connections
          where user_id = new.id and status = 'active'
          order by created_at asc limit 1
        );
  end if;
  return new;
end;
$$;
create trigger users_downgrade_teardown
  after update of plan on public.users
  for each row execute function public.mark_excess_connections_on_downgrade();

create index if not exists bank_connections_pending_removal_idx
  on public.bank_connections (status) where status = 'pending_removal';
```
- [ ] Verify via `execute_sql` (creds RPC returns the sandbox values as service_role; downgrade trigger marks excess in a rolled-back tx); MCP `get_advisors` clean (the SECURITY DEFINER funcs are service_role-only → no 0029). Mirror + commit (gated).

---

### Task 3: Plaid adapter (`_shared/plaid.ts`) + `bank-link` Edge Function

**Files:** Create `supabase/functions/_shared/plaid.ts`, `supabase/functions/_shared/money.ts` (lockstep), `supabase/functions/bank-link/index.ts`. Deploy `bank-link` (verify_jwt=true).

- Adapter implements `BankProvider` against `sandbox.plaid.com`: `/link/token/create`, `/item/public_token/exchange`, `/transactions/sync`, `/item/remove`, `/item/get`. Reads creds via `get_provider_creds` RPC. Amount/sign normalization via the money copy.
- `bank-link` (authenticated; identifies the user from their JWT, does privileged work with service role):
  - `action:'create_link_token'` → adapter.createLinkSession(userId) → `{ link_token }`.
  - `action:'exchange', public_token` → exchange → store access_token via `store_connection_secret` → insert `bank_connections` (provider 'plaid', provider_item_id, vault_secret_id, institution, status 'active') — the Phase 1 free-limit trigger may reject a 2nd (return a clean "upgrade" error) → kick `bank-sync` for the new connection → `{ connection_id, status }`.
  - `action:'disconnect', connection_id` → verify ownership → mark `pending_removal` reason 'user_disconnect' → kick `bank-reconcile` → `{ status:'pending_removal' }` (actual Plaid removal happens in reconcile, idempotent).
- [ ] Deploy; sandbox E2E (Task 6) covers exchange. Commit (gated).

---

### Task 4: `bank-sync` Edge Function — import + matching wire

**Files:** Create `supabase/functions/bank-sync/index.ts` + lockstep `matching.ts`/`similarity.ts`/`merchants.ts` copies under `bank-sync/_core/` (Deno can't import the workspace pkg). Deploy (verify_jwt=false; cron + on-demand kick).

- For each connection due per plan (`dueForSync`) OR the kicked connection: get access token via `get_connection_secret`; adapter.fetchTransactions(cursor) → upsert `transactions` (idempotent on `provider_transaction_id`) advancing `sync_cursor`; for each NEW transaction run the matcher against the user's unmatched receipt-origin expenses (`origin='receipt'`, no transaction_id):
  - **auto (≥0.85):** attach — set the receipt-expense `transaction_id`, `origin='matched'`, `match_confidence`, `matched_at`; insert a `match_proposals` row `{kind:'match', status:'accepted', auto:true, score}`. Do NOT create a separate expense.
  - **propose (≥0.55):** create a transaction-origin expense (`origin='transaction'`, transaction_id set) + a `match_proposals` `{kind:'match', status:'proposed', auto:false, score, expense_id:<the receipt expense>, transaction_id}` for the user to confirm.
  - **none:** create a transaction-origin expense only.
- Respect the origin CHECK + FK ordering. Log a `bank_connection_events` `sync`. On Plaid error mark connection `status='error'` (retry next run).
- [ ] Deploy; E2E in Task 6. Commit (gated).

---

### Task 5: `bank-reconcile` Edge Function + cron — the teardown engine (§16)

**Files:** Create `supabase/functions/bank-reconcile/index.ts`. Deploy (verify_jwt=false). Add cron.

- Processes every `bank_connections` where `status='pending_removal'`: get access token → adapter.removeConnection → on success mark `removed`, `removed_at=now()`, log `teardown_confirmed`; on failure log `teardown_failed` (stays pending_removal, retried). Idempotent (removing an already-removed Item is treated as success). **After confirmed removal, delete the Vault secret** so nothing lingers.
- **Inactivity sweep:** mark `active` connections `pending_removal` reason 'inactivity' when the owning user's activity is stale (proxy: no successful sync and no `users.updated_at` within `INACTIVITY_DAYS`, config default 90) — conservative; log the count.
- **Orphan guard:** mark `pending_removal` any `active` connection whose plan state can't justify it (free user with >1 active that slipped past — mark all-but-oldest).
- **Cron:** `bank-reconcile-sweep` every 15 min kicks the function (via pg_net + Vault anon key, like the extraction sweep). Document that production would also gate sync frequency here.
- [ ] Deploy + cron. E2E in Task 6 exercises disconnect→reconcile→removed and downgrade→reconcile. Commit (gated).

---

### Task 6: Full sandbox E2E (the money-leak proof)

**Files:** temp `apps/web/.bank-e2e.mjs` (deleted after).

- [ ] Script (controller-run; creds from `.superpowers/sdd/plaid-sandbox.env`; demo user via anon):
  1. `/sandbox/public_token/create` (ins_109508, transactions) → public_token.
  2. Call `bank-link` exchange (as demo, with JWT) → connection_id; assert a `bank_connections` row `active` with a `vault_secret_id`, and the access token is NOT returned to the client.
  3. Call `bank-sync` → assert `transactions` rows imported (>0) and `sync_cursor` advanced.
  4. Seed a receipt-origin expense that MATCHES one imported transaction (same amount/merchant/date) → re-run `bank-sync` (or a re-match) → assert it auto-merged (`origin='matched'`, transaction_id set, an accepted auto `match_proposals`). Seed a near-miss → assert a `proposed` match_proposal, not auto.
  5. **Teardown proof:** call `bank-link` disconnect → connection `pending_removal` → call `bank-reconcile` → assert connection `removed`, `bank_connection_events` has `teardown_confirmed`, and the Vault secret is gone. Then assert calling `/item/get` at Plaid with the old token now errors (Item removed at provider) — the money leak is closed.
  6. **Downgrade proof:** (premium fixture) create 2 connections, flip plan→free → assert the trigger marked one `pending_removal` → reconcile → removed.
  7. Clean up ALL test rows (connections, transactions, expenses, proposals, events) + Vault secrets; delete the script. Report each assertion.
- [ ] `pnpm turbo run typecheck test build` green; MCP `get_advisors` clean; grep: no `plaid` outside `_shared/plaid.ts`. Commit (gated).

---

### Task 7: Mobile — Bank Connections + match-review

**Files:** Create `apps/mobile/src/app/connections.tsx`, `apps/mobile/src/app/matches.tsx` (or fold match-review into expenses), `apps/mobile/src/lib/bank.ts`. Modify bottom-nav if a slot is added, else reach from settings.

- `connections.tsx`: list the user's `bank_connections` with institution + status (active / needs attention / removing); a "Connect a bank" button → calls `bank-link` create_link_token. **Interactive Plaid Link:** in Expo Go the native SDK isn't available; open Plaid's hosted-link URL via `expo-web-browser` (buildable; the click-through is NOT device-tested — note it). Disconnect button → `bank-link` disconnect, optimistic status → 'removing'. Trust cues per §2 (bank creds never touch us; secured by the provider).
- Match-review: a list of `match_proposals` where `status='proposed'` — each shows the receipt expense vs the transaction; Confirm (merge: absorb the transaction expense, set matched) / Reject (keep separate). Expense detail shows a matched transaction + an Unmatch action (detach into its own transaction-origin expense).
- Free plan: the "Connect" button stays visible; a 2nd connection attempt surfaces the server's upgrade error (never client pre-block).
- [ ] typecheck + expo export clean (device-untested — state it). Commit (gated).

---

### Task 8: Review + wrap-up
- [ ] Whole-3C review (security: tokens never client-side, SECURITY DEFINER funcs service-role-only, teardown idempotent + logged; provider isolation; matching correctness vs decision #1). Fix Critical/Important. Update decisions.md (teardown architecture, inactivity threshold, matching-wire). Re-calibrate 3B thresholds if the sandbox data suggests it. Commit (gated) + summary incl. the money-leak proof.

## Deferred (NOT in 3C)
- Account-deletion teardown: `bank_connections` cascades on user delete, which would orphan the Plaid Item. V1 mitigation: deletion must go through "mark pending_removal → reconcile removes at Plaid → then delete user" — **document as a required admin sequence**; a DB-level pre-delete guard is a follow-up (triggers can't call Plaid). Flag in decisions.md.
- Duplicate-detection UI (receipt-vs-receipt via `duplicateCandidates`) — stretch; the scorer exists (3B), wire the review UI later.
- Real Plaid Link native SDK + production connections (needs a dev build + production approval).
- Teller/MX second adapter — the abstraction makes it additive; not built.
