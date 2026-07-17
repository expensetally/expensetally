# Phase 4C: Duplicate Detection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox (`- [ ]`) steps.

**Goal:** Flag likely double-counted expenses (two photos of the same receipt, a receipt entered twice) so the dashboard doesn't lie — reusing the 3B similarity scorer receipt-vs-receipt at a stricter threshold. **Flag for review only; never auto-delete** (§10). A `detect-duplicates` worker writes `match_proposals(kind='duplicate')`; mobile + web surface them; the user dismisses ("not a duplicate") or removes one (user-initiated delete).

**Architecture:** A pure `findDuplicatePairs` in `packages/core` (batch wrapper over `duplicateCandidates`, canonical pair ordering, ≥ `DUPLICATE_THRESHOLD`=0.9) — TDD. A `detect-duplicates` Edge Function (service role) scores a user's real-spend expenses (origin receipt/matched/manual) and inserts new `kind='duplicate'` proposals (idempotent — skips existing). Kicked after an expense is saved + a daily cron. Review UIs list the proposals; resolve = reject (dismiss) or remove-duplicate (delete the flagged expense + mark accepted).

**Tech Stack:** `@expense-tally/core` (3B matcher + new pair helper), a Supabase Edge Function + pg_cron, the existing mobile `matches.tsx` + web expenses surfaces, live `match_proposals`/`expenses` tables (schema already supports duplicates: `duplicate_expense_id`, `kind` check, partial unique index).

## Global Constraints
- **🚫 NO GIT COMMITS without explicit user permission.** No Docker — Supabase via MCP; mirror migrations.
- **NEVER auto-delete** a flagged expense — the proposal is a dismissable flag; removal is always user-initiated.
- Reuse the tested 3B scorer (lockstep copy in the EF, like bank-sync). `DUPLICATE_THRESHOLD`=0.9. No provider names involved.
- Money bigint; multi-currency — only compare same-currency expenses (the scorer already returns 0 across currencies).
- Canonical pair ordering so (A,B) and (B,A) aren't both flagged; respect the `(expense_id, duplicate_expense_id) where kind='duplicate'` unique index.
- `match_proposals` is owner read + owner update (status/resolved_at) only (Phase 1 grants); the worker (service role) inserts. Verify RLS lets the user resolve their own duplicate proposals; expenses delete is owner-granted.
- Reports/approval concepts stay absent. Nothing device-tested (decision #15) — mobile via typecheck+export; backend sandbox-tested via node scripts.

---

### Task 1: Core `findDuplicatePairs` (TDD)

**Files:** Create `packages/core/src/duplicates.ts`, `packages/core/src/duplicates.test.ts`; modify `index.ts`.

**Interfaces:**
- Consumes: `duplicateCandidates`, `DUPLICATE_THRESHOLD`, `Matchable` from `./matching`.
- Produces:
  - `type DupExpense = { id: string; createdAt: string } & Matchable`
  - `findDuplicatePairs(expenses: DupExpense[]): Array<{ expenseId: string; duplicateExpenseId: string; score: number }>` — all unordered pairs scoring ≥ DUPLICATE_THRESHOLD, each returned once in a **canonical order** (`expenseId` = the OLDER by `createdAt`, tie-break by id string) so the newer is the flagged `duplicateExpenseId`; sorted desc by score.

- [ ] TDD: two identical expenses → one pair (older as expenseId); three identical → 3 pairs (all combinations, each once, canonical); different-currency pair excluded; below-threshold excluded; self never paired; stable canonical ordering regardless of input order. Export from index. Full suite + typecheck green. Commit (gated).

---

### Task 2: `detect-duplicates` Edge Function + cron + kick wiring

**Files:** Create `supabase/functions/detect-duplicates/index.ts` + lockstep `_core/matching.ts` (copy from bank-sync) + `_core/duplicates.ts` (lockstep of Task 1). Migration `duplicate_detection_cron`. Modify mobile save paths to kick.

**Interfaces:**
- Consumes: `expenses`, `match_proposals`.
- Produces: `POST /functions/v1/detect-duplicates` body `{ user_id? }` (verify_jwt=false; internal worker). For the given user (or sweep all users with recent expense activity): fetch expenses `origin in ('receipt','matched','manual')` with an amount, map to `DupExpense` (merchant, amountMinor: BigInt(amount_minor), currency, date: spent_on, id, createdAt: created_at); `findDuplicatePairs`; for each pair not already having a `kind='duplicate'` proposal (by the unique pair), insert `match_proposals { user_id, expense_id, duplicate_expense_id, kind:'duplicate', score, status:'proposed', auto:true }`. Idempotent. Return `{ flagged: n }`.

- [ ] **Apply migration:** a daily `detect-duplicates-sweep` cron (`net.http_post` to the function with the anon-key bearer, like the other sweeps). Mirror.
- [ ] **Deploy** the function (verify_jwt=false).
- [ ] **Kick wiring:** after a successful expense save in mobile `review/[receiptId].tsx` and `manual.tsx` (and web expense create if any), fire-and-forget `supabase.functions.invoke('detect-duplicates', { body: { user_id } })`. Best-effort; the cron is the backstop.
- [ ] Advisors clean. Commit (gated).

---

### Task 3: Mobile duplicates review (fold into matches.tsx)

**Files:** Modify `apps/mobile/src/app/matches.tsx`, `apps/mobile/src/lib/bank.ts` (add duplicate fetch/resolve).

**Interfaces:**
- `fetchDuplicateProposals()` — proposed `kind='duplicate'` proposals joined to BOTH expenses (the original + the flagged duplicate: merchant/amount/date/origin).
- `resolveDuplicate(proposalId, action)`: `'dismiss'` → mark proposal `rejected` + resolved_at (keep both expenses); `'remove'` → delete the `duplicate_expense_id` expense (owner delete) + mark proposal `accepted` + resolved_at. NEVER delete without the user's explicit action.
- matches.tsx: a "Possible duplicates" section above/below the match proposals — each shows the two expenses side by side with "Not a duplicate" / "Remove the duplicate" (confirm dialog on remove). Empty state.
- [ ] Verify: `pnpm --filter mobile typecheck` + `npx expo export --platform web`. Commit (gated).

---

### Task 4: Web duplicates review

**Files:** Create `apps/web/src/app/(app)/expenses/duplicates/page.tsx` + a server action; link from the expenses page + settings.

- List proposed duplicate proposals (both expenses); "Not a duplicate" / "Remove the duplicate" server actions (same semantics as mobile). getUser guard, RLS-scoped. Empty state. A small "Possible duplicates (N)" link on the expenses page when N>0.
- [ ] Verify: `pnpm --filter web typecheck` + build. Commit (gated).

---

### Task 5: E2E + review + wrap-up

- [ ] **Sandbox E2E (controller, demo user, cleaned up):** seed two near-identical receipt-origin expenses (same merchant/amount/date, different ids) + one clearly different; call `detect-duplicates` with the user_id; assert exactly one `kind='duplicate'` proposal was created with the older as `expense_id`; call it AGAIN → assert no duplicate proposal (idempotent); simulate resolve `remove` (delete duplicate expense + mark accepted) via the same query the app uses → assert the flagged expense is gone and the proposal accepted; clean up.
- [ ] `pnpm turbo run typecheck test build` green; advisors clean; grep no provider leaks.
- [ ] Whole-4C review (never-auto-delete honored; canonical pairing correct; idempotency; RLS on resolve; lockstep matches core). Fix Critical/Important.
- [ ] Update decisions.md. Commit (gated) + summary.

## Deferred (NOT in 4C)
- Auto-merge of duplicates (the brief forbids auto-delete; only flag + user action).
- Cross-channel dedup heuristics beyond the amount/merchant/date scorer.
- Bulk "resolve all" — one at a time in V1.
