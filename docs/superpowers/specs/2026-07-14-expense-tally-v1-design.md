# Expense Tally V1 — Design Spec

*2026-07-14. This spec binds the build. Detail lives in [architecture.md](../../architecture.md) (schema, interfaces, job flows), [decisions.md](../../decisions.md) (judgment calls), and [ux-research.md](../../ux-research.md) (per-flow pattern research). The product brief and `Expense_Tally_Plan.docx` are the source requirements.*

## What we're building

A mobile-first expense tracker for solo owners: **capture a receipt → AI extracts → auto-categorize → sync to accounting**, with a bank/card feed alongside and **matching** merging a transaction and its receipt into one expense. Not an Expensify clone — no approval workflows, teams, reimbursements, corporate cards, travel, spend management, bill pay, invoices, chat, mileage, per diem, two-way sync, non-QBO connectors, report builders, or policy engines. Anything on that list requires stopping and asking.

## Success criteria (phase exits)

1. **Foundation:** monorepo builds; schema + RLS migrated; generated types in `packages/core`; auth works.
2. **Capture loop:** a photographed receipt becomes a clean, categorized expense in seconds; manual entry works; offline capture never loses a receipt.
3. **Email + bank:** forwarded receipt emails land automatically; matching confirmed on real (sandbox) accounts; zero orphaned provider connections — reconciliation job proves it.
4. **Sync & monetize:** expenses flow one-way to QuickBooks; free/premium enforced server-side; paid tier live.
5. **Android + reports + polish:** Android ships off the same codebase; reports export PDF/CSV as a pure view over expenses.

## Architecture (summary — full detail in architecture.md)

- **Stack (fixed):** Expo RN + TS mobile; Next.js web (dashboard only); Supabase backend; pnpm + Turborepo monorepo; `packages/core` shared types/logic, types generated from schema.
- **Data model:** `expenses` is the record; `receipts` and `transactions` are inputs with nullable FKs; matching attaches at import time (decision #1). RLS owner-only on every table; money in integer minor units; UTC timestamps.
- **Providers behind interfaces, names never leak:** `BankProvider` (Plaid), `ExtractionProvider` (Mindee first, bake-off before Phase 2 exit), `InboundMailAdapter` (Postmark, pending domain), `AccountingConnector` (QBO), `DocumentScanner` (the one native seam).
- **Pipeline:** all three capture channels enqueue the same extraction job (pgmq + pg_cron + Edge Function workers); extraction never blocks UI; interactive captures review-before-save, async captures land flagged `needs_review` (decision #5).
- **The money leak:** idempotent `teardownConnection()` on disconnect/downgrade/deletion/inactivity + daily reconciliation job + `bank_connection_events` audit ledger. Plaid sandbox only until launch (lifetime trial cap).
- **Plan limits:** DB triggers + Edge Functions only. Client is never the enforcement point.

## Error handling (the load-bearing cases)

- Inbound email: unknown sender ⇒ quarantined (releasable), zero-attachment ⇒ explained bounce; every email ends as an expense or a visible failure row.
- Extraction failure ⇒ visible "needs review" state on the expense; the original image is already stored — no capture is ever lost.
- Ambiguous matches ⇒ user confirmation via `match_proposals`; never silently guessed; always unmatchable.
- Teardown failure ⇒ logged event + retried by reconciliation; connection stays `pending_removal` until provider confirms.

## Testing (required by brief §14)

Unit + property tests on: matching scorer and duplicate thresholds, money math, plan-limit triggers, teardown idempotency, inbound email parsing (multi-attachment, inline, forwarded chains, HTML-only, empty).

## Visual identity

Governed by [design-system.md](../../design-system.md): the user-supplied reference kit in `/Screenshots` (cream `#F2F3E8`, lime `#E7FE55`, black pills), replicated faithfully in element anatomy, palette, and hierarchy — supersedes the brief's green palette (decision #11). Copy stays ours, plain-spoken. UX structure per flow still governed by ux-research.md.

## Open items

- Service role key / DB password needed before Phase 1 migrations.
- Extraction bake-off vendor #2 choice at Phase 2 exit.
- Commercial usage rights for the reference UI kit before launch.
