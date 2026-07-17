# Phase 4 — Decomposition & Order

Phase 4 ("Sync & monetize", build order §13): QuickBooks one-way sync, the rich web dashboard, free/premium enforcement + billing, and duplicate detection (stretch). Split into sub-phases, each independently demonstrable, like Phases 2–3.

| Sub-phase | Scope | External dependency | Testable now? |
|---|---|---|---|
| **4B — Web dashboard** | App shell (sidebar + period), Dashboard (spend-by-category donut, spend-over-time bars, top merchants, filters, CSV export), Expenses table (filter/sort/search/export), Expense detail (web), Settings shell. Charts hand-rolled SVG (no dep). | None | **Yes** (build + live read via demo user) |
| **4C — Duplicate detection** | Reuse 3B `duplicateCandidates` receipt-vs-receipt; a worker/pass that flags dupes to `match_proposals` (kind='duplicate'); a review surface. Never auto-delete. | None | **Yes** |
| **4A — QuickBooks sync** | `AccountingConnector` interface (core) + QBO adapter (Edge Function), OAuth2, one-way push of expenses + receipt images, `sync_records` state + retry, category→QBO-account mapping UI. | **QBO Online sandbox app (client_id + secret + OAuth redirect)** — flag to user. Build + sandbox-test once provided. | **Partial** (blocked on QBO creds) |
| **4D — Free/premium billing** | RevenueCat fronting Apple IAP + Stripe (decision #6); `users.plan` via webhook; downgrade → connection teardown (wired in 3C). Plan LIMITS already server-enforced (Phase 1 triggers). | **RevenueCat + Stripe accounts + Apple Developer (IAP)** — heavily blocked; IAP needs a dev build + device. | **No** (account/device-blocked) |

**Order:** 4B → 4C → 4A → 4D. 4B is the biggest unblocked value (the web app is currently a bare sign-in + shell). 4C is small and reuses 3B. 4A needs QBO sandbox creds (ask). 4D is the most account/device-blocked — the *enforcement* half is already done (triggers + teardown); the *billing* half waits on accounts.

**Credential asks (parallelizable — the user can drop these in while 4B is built):**
- QuickBooks Online **sandbox** app: `client_id`, `client_secret`, and an OAuth redirect URI to whitelist (for 4A).
- Billing: whether to proceed with RevenueCat + Stripe now or defer 4D past V1 (IAP needs an Apple Developer account + a dev build, neither available here).

**Standing constraints:** no git commits without go-ahead; no Docker (Supabase via MCP); provider names only in adapters (QBO adapter isolation like Plaid); plan limits server-side only; reports never grow a workflow; free tier keeps CSV export (§7); multi-currency per decision #2 (no FX blending). Nothing device-tested yet (decision #15).
