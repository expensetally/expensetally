# Phase 3 — Decomposition & Order

Phase 3 in the build order bundles five subsystems: inbound email capture, the bank-provider abstraction + Plaid adapter, transaction import, the matching engine, teardown/reconciliation jobs, and budgets. That is too much for one plan, so it splits into sub-phases, each independently demonstrable, mirroring the 2A/2B split.

| Sub-phase | Scope | External-credential dependency | Testable now? |
|---|---|---|---|
| **3A — Inbound email capture** | `InboundMailAdapter` + Postmark webhook Edge Function → resolve alias → validate sender → attachments become receipts on the 2A pipeline; quarantine/bounce/failure lifecycle | Postmark account + MX on `in.expensetally.com` for REAL mail. Build + **simulate** with crafted webhook payloads now. | **Yes** (simulated E2E) |
| **3B — Matching engine + duplicate detection** | Pure scoring in `packages/core` (amount + merchant + date proximity), auto-merge vs propose thresholds, duplicate detection at a different threshold. Unit-tested against synthetic data. | None | **Yes** (pure unit tests) |
| **3C — Bank abstraction + Plaid adapter + import + teardown** | `BankProvider` interface, Plaid adapter, connection lifecycle, transaction import worker, **teardown + reconciliation jobs** (the money leak), matching wired on import | Plaid sandbox `client_id`+`secret`; live Link flow needs a client/browser. Build + **mock-test** teardown/reconciliation now; flag live Link. | **Partial** (teardown/reconciliation testable; live Plaid blocked) |
| **3D — Budgets** | Budget CRUD (mobile), actual-vs-budget computation in core, threshold alerts. Server plan-limit already enforced (1 budget free). | None | **Yes** |

**Order:** 3A → 3D → 3B → 3C. Rationale: 3A is highest brief value and fully simulatable; 3D is self-contained and adds mobile surface; 3B is pure logic that 3C consumes; 3C is the most credential-blocked, so it comes last and its live-Plaid portion is explicitly gated on the user providing sandbox credentials.

**Standing constraints across all of Phase 3** (from the brief §6, §14, §16 and prior decisions):
- No git commits without the user's go-ahead. No Docker — Supabase via MCP. Every new DB object needs explicit GRANTs (decision #13).
- **Provider names only inside adapters** — `plaid`/`postmark` never leak into `apps/*` or `packages/*` domain code.
- **Connection teardown is mandatory and idempotent** — the compounding money leak (§16 #1). Reconciliation job tears down orphans. Build this in 3C, not "later".
- Plan limits server-side only. Reports never grow a workflow. Bank credentials never touch our servers.
- Nothing device-tested yet (decision #15) — mobile portions verified by typecheck + expo web export; backend portions get simulated/mock E2E via MCP + node scripts.
