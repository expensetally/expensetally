# Phase 3D: Budgets Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development. Steps use checkbox (`- [ ]`) syntax.

**Goal:** A user can set a monthly budget (overall or per-category), see live actual-vs-budget progress with threshold coloring, and the free-plan one-budget limit is enforced server-side and surfaced gracefully.

**Architecture:** Pure budget math in `packages/core` (spend-for-budget, progress + threshold state) tested against synthetic data. A mobile `/budgets` screen reads the user's budgets + current-month expenses, computes progress via core, and renders the Finly-styled stat card + per-budget progress rows (Pattern 9–11). Create/edit via a sheet; the existing free-plan trigger (1 budget) is caught and turned into an upgrade hint. No new tables — `budgets` exists with owner CRUD and the plan-limit trigger from Phase 1.

**Tech Stack:** `@expense-tally/core` (money, vitest), the existing mobile stack (expo-router, theme, category-sheet), the live Supabase `budgets`/`expenses`/`categories` tables.

## Global Constraints

- **🚫 NO GIT COMMITS without explicit user permission.**
- No Docker / no local Supabase; verify mobile via `pnpm --filter mobile typecheck` + `npx expo export --platform web`; verify budget math via vitest; verify the live path via a node script (demo user) that cleans up after itself. **Nothing device-tested** (decision #15) — say so.
- Money is bigint minor units; sum via `addMinor`; display via `formatMinor`; parse input via `parseAmountToMinor`. DB writes send `amount_minor` as a JS number.
- **Multi-currency (decision #2):** a budget has a `currency`; it only measures expenses in that same currency. Foreign-currency expenses are excluded from that budget's progress (don't convert). Default a new budget's currency to the user's `home_currency`.
- **Plan limits server-side only:** the DB trigger enforces free = 1 budget (raises `PLAN_LIMIT: free plan allows one budget`). The client MUST NOT pre-block; it attempts the insert and, on that specific error, shows an upgrade hint. Never hide the add button based on client-side plan state alone.
- Threshold semantics (per-budget `alert_threshold_pct`, default 80): `under` = pct < threshold; `approaching` = threshold ≤ pct < 100; `over` = pct ≥ 100. Colors: under = `accentDeep`, approaching = `error`-adjacent amber (add a token if needed, else reuse accent for under / a warm tone), over = `error`. Use existing tokens; if an amber is needed add `theme.warn`.
- Design tokens + component anatomy from design-system.md §2/§4 (screen 3). Copy is ours, plain-spoken.
- `budgets` uniqueness (Phase 1 partial indexes): one overall budget per user (category_id null), one per category. The edit/create flow must respect this — catch unique-violation and explain ("You already have a budget for this category").
- Reports/approval concepts stay absent. Budgets are a read over expenses + a limit, nothing more.

---

### Task 1: Core budget math (TDD)

**Files:**
- Create: `packages/core/src/budgets.ts`
- Modify: `packages/core/src/index.ts`
- Test: `packages/core/src/budgets.test.ts`

**Interfaces:**
- Consumes: `addMinor` from `./money`.
- Produces (used by the mobile screen):
  - `type BudgetLike = { id: string; category_id: string | null; amount_minor: number; currency: string; alert_threshold_pct: number }`
  - `type ExpenseLike = { category_id: string | null; amount_minor: number; currency: string; spent_on: string }`
  - `type BudgetState = 'under' | 'approaching' | 'over'`
  - `spentForBudget(budget: BudgetLike, expenses: ExpenseLike[]): bigint` — sums same-currency expenses; overall budget (category_id null) counts ALL same-currency expenses, per-category counts only that category
  - `budgetProgress(budget: BudgetLike, expenses: ExpenseLike[]): { spentMinor: bigint; limitMinor: bigint; pct: number; state: BudgetState; remainingMinor: bigint }` — pct = floor(spent/limit*100) (0 if limit 0, though limit>0 is enforced); remaining can be negative
  - `monthRange(year: number, month1to12: number): { from: string; to: string }` — ISO date bounds `[from, to]` inclusive-exclusive is fine; document which. (Pure — caller passes the year/month; do NOT call Date.now here.)
  - `filterToMonth(expenses: ExpenseLike[], range: { from: string; to: string }): ExpenseLike[]` — spent_on in [from, to)

- [ ] **Step 1: Write the failing tests** — cover: overall budget sums all same-currency expenses; per-category sums only its category; foreign-currency expenses excluded; under/approaching/over at threshold boundaries (e.g. threshold 80: 79%→under, 80%→approaching, 100%→over, 120%→over with negative remaining); pct floor; monthRange bounds (Feb, Dec→Jan rollover for `to`); filterToMonth excludes out-of-range dates. Use bigint literals for amounts.

- [ ] **Step 2: RED** — `pnpm --filter @expense-tally/core test -- budgets` → module not found.

- [ ] **Step 3: Implement `budgets.ts`.** Key correctness: sum with `addMinor` over `BigInt(e.amount_minor)`; `pct = limit>0 ? Number((spent*100n)/limit) : 0` (bigint division floors); state from pct vs threshold; `monthRange(y, m)` → from = `${y}-${pad(m)}-01`, to = first day of next month (roll year on m=12). Pad helper. Export from index.

- [ ] **Step 4: GREEN** — `pnpm --filter @expense-tally/core test && typecheck` all green.

- [ ] **Step 5: Commit (gated)** — `feat(core): budget progress and threshold math`

---

### Task 2: Mobile budgets data layer

**Files:**
- Create: `apps/mobile/src/lib/budgets.ts`

**Interfaces:**
- Consumes: `supabase` client, core `monthRange`/`filterToMonth`, `Budget`/`Category`/`Expense` types.
- Produces:
  - `fetchBudgets(): Promise<Budget[]>` — user's budgets (RLS-scoped), overall first then by category name
  - `fetchCurrentMonthExpenses(reference: Date): Promise<Expense[]>` — expenses with spent_on in the current month (compute range with `monthRange(ref.getFullYear(), ref.getMonth()+1)`; query `.gte('spent_on', from).lt('spent_on', to)`)
  - `createBudget(input: { category_id: string | null; amount_minor: number; currency: string; alert_threshold_pct: number }): Promise<{ ok: true; budget: Budget } | { ok: false; reason: 'plan_limit' | 'duplicate' | 'error'; message: string }>` — insert; map the trigger's `PLAN_LIMIT:` message → `plan_limit`, unique-violation (Postgres 23505) → `duplicate`, else `error`
  - `updateBudget(id, patch): Promise<...>` and `deleteBudget(id): Promise<void>`

- [ ] **Verify:** typecheck (this file is exercised by Task 3 + the Task 4 live script). Commit (gated) — `feat(mobile): budgets data layer with plan-limit handling`

---

### Task 3: Mobile Budgets screen + bottom-nav slot

**Files:**
- Create: `apps/mobile/src/app/budgets.tsx`, `apps/mobile/src/components/budget-sheet.tsx`
- Modify: `apps/mobile/src/components/bottom-nav.tsx` (add a `budgets` slot: capture / expenses / budgets / settings)
- Modify: `apps/mobile/src/lib/theme.ts` only if an amber `warn` token is needed

**Interfaces:**
- Consumes: Task 1 core math, Task 2 data layer, `category-sheet.tsx`, theme, `formatMinor`/`parseAmountToMinor`.
- Produces:
  - `/budgets` screen: stat card (total budget across same-currency budgets in home_currency + budget count, per design-system screen 3); a row per budget: category name (or "Overall"), progress bar colored by `state`, right-aligned "$X left" / "$X over" (over uses `theme.error`), "$spent of $limit" beneath via `formatMinor`. Pull-to-refresh. Empty state ("No budgets yet. Set a monthly limit and track it here." + "New budget" pill). `<BottomNav active="budgets" />`.
  - "New budget" pill → `budget-sheet` (create). Row tap → `budget-sheet` (edit, with delete). Sheet fields: amount (numeric via parseAmountToMinor), scope (Overall vs a category via the category-sheet), alert threshold (a small stepper or preset chips 50/80/90/100, default 80), currency (defaults home_currency, editable 3-letter in a "More" area).
  - On create, handle the data layer's result: `plan_limit` → inline upgrade hint ("Free includes one budget. Upgrade for more."); `duplicate` → "You already have a budget for that category."; success → close + refresh.
- BottomNav update: 4 circular icons; keep active-state styling + a11y; budgets glyph consistent with the set.

- [ ] **Verify:** `pnpm --filter mobile typecheck` + `npx expo export --platform web`. Device untested — state so. Commit (gated) — `feat(mobile): budgets screen, edit sheet, bottom-nav slot`

---

### Task 4: Live verification + wrap-up

**Files:** temp `apps/web/.budget-e2e.mjs` (deleted after).

- [ ] **Step 1: Live script (demo user, from apps/web, env from root .env):**
  1. Sign in as demo. Read home_currency.
  2. Insert 2 same-currency expenses this month (one in a known category, one overall-only) via the client (origin 'manual'). Record ids.
  3. Create an OVERALL budget (amount below total spend to force `over`). Read it back; fetch this month's expenses; compute `budgetProgress` with the SAME core function the app uses (import from built core or replicate the call) — assert state==='over' and remaining<0.
  4. Attempt a SECOND budget as the free demo user → assert the data-layer path returns `plan_limit` (the trigger raised `PLAN_LIMIT:`).
  5. Update the budget's amount above spend → assert state flips to 'under'.
  6. Delete the budget + the 2 expenses. Assert clean (counts 0 for the created rows).
  - Print each assertion result. Delete the temp script.
- [ ] **Step 2:** `pnpm turbo run typecheck test build` green; MCP `get_advisors` security clean; grep confirms no provider-name leaks.
- [ ] **Step 3: Commit (gated) + wrap-up** — summarize budgets live; note device-untested; update decisions.md if any judgment call was made.

## Deferred (NOT in 3D)
- Push-notification budget alerts (needs expo-notifications + a server trigger) — in-app visual alerts only for now; note as a premium-alert follow-up.
- Web budgets screen (Phase 4 web dashboard).
- Budget history / trends across months (V1 shows the current month).
