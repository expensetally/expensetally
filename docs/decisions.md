# Expense Tally — Decision Log

Every assumption and judgment call, logged for review. Newest at the bottom.

## 2026-07-14

**1. Matching model: attach-at-import, not expense-merge.**
When a transaction imports, the matcher scores it against unmatched receipt-origin expenses. High confidence attaches the transaction to the existing expense; ambiguous creates a transaction-origin expense plus a `match_proposal` for the user. *Why:* merging two live expense rows after the fact creates edit-conflict cases ("which row did the user annotate?") and a messier undo. Attaching means the high-confidence path never shows the user two records for one purchase. Auto-merges still log through `match_proposals` so undo/unmatch history is uniform. Proposed 2026-07-14; presented with the schema review, no veto.

**2. Multi-currency: no FX conversion in V1.**
Currency is stored per expense (extraction demands it anyway). Dashboard totals are computed in `users.home_currency`; foreign-currency expenses are grouped and totaled separately per currency. *Why:* a converted total needs an FX-rate source (a paid/complex dependency) and silently-approximate numbers make the dashboard lie — the thing we're selling is clarity. Revisit if pilot users show real multi-currency volume.

**3. Inbound mail provider: Postmark behind `InboundMailAdapter`.**
*Why:* strong inbound parsing (attachments, inline images normalized), simple webhook. Adapter means Mailgun/SES swap is contained. **Open item: confirm we own `expensetally.com` / can set MX for `in.expensetally.com` before Phase 2.**

**4. Extraction: wire Mindee first, behind `ExtractionProvider`.**
Receipt-specialized, free monthly allowance fits pilot volume. A second vendor (Google Document AI or Veryfi) is added behind the same interface for the accuracy bake-off on real receipts before the Phase 2 exit review. No vendor name outside the adapter.

**5. Extraction never blocks; review-before-save only on the interactive path.**
From UX research (see ux-research.md, Pattern 1): interactive single capture shows the review screen when extraction returns; batch, email, and offline captures create expenses directly with `needs_review` set when any field is low-confidence. *Why:* the brief requires both "review screen before save" (§8) and "every inbound email produces an expense" (§5) — those meet coherently only if review-before-save is the interactive fast path, and everything asynchronous lands as a visible, flagged expense instead of waiting in an invisible queue. Failed extraction is a visible, explained state — never a lost capture.

**6. Billing (Phase 4): RevenueCat fronting Apple IAP + Stripe for web.**
iOS digital subscriptions must use Apple IAP; RevenueCat (free tier at our volume) unifies IAP + Stripe entitlements and writes `users.plan` via webhook, keeping enforcement server-side. Flagged early because it's a vendor commitment.

**7. Queue: Supabase Queues (pgmq) + pg_cron, not an external queue service.**
*Why:* zero added infra cost, transactional with the data it operates on, and Edge Function workers keep extraction serverless (pay per receipt). Revisit only if job volume outgrows Postgres.

**8. Added tables beyond the brief's list:** `sender_addresses` (verified forwarding senders), `inbound_emails` (quarantine + "every email accounted for" ledger), `match_proposals` (never-silently-guess + undo history), `bank_connection_events` (idempotent, logged teardowns the reconciliation job can audit). Each exists to satisfy an explicit brief requirement that had no home in the original ten tables.

**9. Supabase keys received 2026-07-14** (project `pftpqgvapqydlyhvdctp`): anon + publishable keys stored in local `.env` (git-ignored). Auth service verified reachable. **Open item: service role key or DB password needed to run migrations in Phase 1.**

**10. Reports boundary reaffirmed:** `reports` is a name + date range + join table. No status, submit, approver, or reimburse concepts will be added in V1 under any framing.
