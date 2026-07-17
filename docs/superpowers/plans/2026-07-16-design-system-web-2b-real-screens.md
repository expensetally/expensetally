# Web Design System — Phase 2b (Migrate Real Screens) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Migrate the built web screens onto the Phase-2a shell + component library — Dashboard (to the mockup layout with live data), Expenses (list/table/detail/duplicates), a NEW Budget & Goals screen, Settings, and Sign-in — reproducing `Expense Tally Design System/Expense Tally Web Design System.dc.html` 1:1 while preserving every existing behavior (auth, queries, CSV export, filters, sort, duplicates, category CRUD).

**Architecture:** Screens are server components using the existing `lib/queries.ts` data layer + `@expense-tally/core` aggregations; they compose the Phase-2a primitives (`Button`, `SegmentedTabs`, `DataTable`, `SearchInput`, `SelectField`, `Badge`, `Avatar`, `Icon`) and charts (`AreaChart`, `BudgetGauge`, `CategoryBars`). A small prep task adds the enablers the screens need (overlay alpha tokens, AreaChart header slots, a pathname-driven Topbar title, a web budgets query).

**Tech Stack:** Next 16.2.10 (App Router, server components + server actions, `proxy.ts` middleware — do NOT rename), React 19.2.4, Tailwind v4, `@expense-tally/core`, `@expense-tally/tokens`.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-web-design.md`
**Design source (in repo):** `Expense Tally Design System/Expense Tally Web Design System.dc.html` (`WEB.dc.html`).
**Depends on:** Phase 2a (COMPLETE) — shell + primitives + charts + `/design-system`.

## Global Constraints

- **NO COMMITS.** No-commit mode on `master`. Implementers leave work in the working tree; never `git commit`/branch. `git add` lines are staged-only reminders for later user authorization.
- **Preserve behavior.** This is a re-skin + re-layout, NOT a logic change. Auth guards, RLS-scoped queries, CSV export routes, filters, sort, duplicate detection, and settings server actions must all keep working exactly. Do not touch `lib/queries.ts` fetchers' semantics (you may ADD fetchers).
- **1:1 fidelity** to `WEB.dc.html`. Token-derived styling only — use Tailwind utilities from the extended `@theme` and `@expense-tally/tokens`; the sanctioned exception is black/white opacity overlays and source-faithful rgba tints, now available as `overlay*` tokens (Task 1).
- **Copy literal (D-W1)** — reproduce mockup copy verbatim (e.g. the AI card "Ask Sundae AI"). EXCEPTION D-W3: the live shell user chip already shows the real user (Phase 2a); other live data (totals, transactions, categories) is the user's real data, not mockup sample numbers.
- **D-W2 — Dashboard data:** wire widgets that map to a real V1 metric to live data; render genuinely-aspirational widgets (AI card CTA) as placeholder, clearly non-live.
- **Next 16** is non-standard: per `apps/web/AGENTS.md`, read `node_modules/next/dist/docs/` before using an unfamiliar API. `searchParams` is a Promise (await it). Keep `proxy.ts`.
- **Verification:** `pnpm --filter web typecheck` + `build` pass after each task; existing tests stay green; live-read smoke where noted.

---

## File Structure

**Created:**
- `apps/web/src/app/(app)/budgets/page.tsx` — NEW Budget & Goals screen
- `apps/web/src/components/dashboard-tabs.tsx` — client wrapper for the Weekly/Monthly/Yearly period tabs (if needed)
- test files as noted

**Modified:**
- `packages/tokens/src/colors.ts` + `css.ts` + `tokens.test.ts` — overlay alpha tokens (Task 1)
- `apps/web/src/app/tokens.generated.css` — regenerated (Task 1)
- `apps/web/src/components/charts/area-chart.tsx` — optional header slot (Task 1)
- `apps/web/src/components/topbar.tsx` — pathname-driven title (Task 1)
- `apps/web/src/app/(app)/layout.tsx` — Topbar title wiring (Task 1)
- `apps/web/src/lib/queries.ts` — add `fetchBudgetsWithSpend` (Task 1)
- `apps/web/src/app/(app)/dashboard/page.tsx` — rebuild (Task 2)
- `apps/web/src/components/expenses-table.tsx` + `apps/web/src/app/(app)/expenses/page.tsx` + `[id]/page.tsx` + `duplicates/page.tsx` — migrate (Task 3)
- `apps/web/src/app/(app)/settings/page.tsx` — reskin (Task 4)
- `apps/web/src/app/sign-in/page.tsx` — reskin (Task 5)

---

## Task 1: Prep enablers (overlay tokens, AreaChart header, Topbar title, budgets query)

**Files:**
- Modify: `packages/tokens/src/colors.ts`, `packages/tokens/src/css.ts`, `packages/tokens/src/tokens.test.ts`
- Regenerate: `apps/web/src/app/tokens.generated.css`
- Modify: `apps/web/src/components/charts/area-chart.tsx`, `apps/web/src/components/topbar.tsx`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/lib/queries.ts`

**Interfaces:**
- Produces: overlay Tailwind utilities `bg-black-a06/a08/a14/a40`, `bg-lime-a15` (values `rgba(0,0,0,0.06/0.08/0.14/0.4)`, `rgba(231,254,85,0.15)`).
- Produces: `AreaChart` gains optional props `title?: string`, `headerIcon?: IconName`, `headerActions?: React.ReactNode` — when present, renders the source card header (WEB.dc.html:126–131: leading circled icon, title, two circular action buttons).
- Produces: `Topbar` derives its `title` from `usePathname()` mapped through `NAV_ITEMS`/`SETTINGS_ITEM` labels (fallback "Dashboard"); keeps the optional `subtitle` prop and search/bell no-ops.
- Produces: `fetchBudgetsWithSpend(period): Promise<BudgetRow[]>` in `queries.ts` — see Step 5.

- [ ] **Step 1: Add overlay tokens to `colors.ts`**

Append to the `colors` object in `packages/tokens/src/colors.ts` (before the closing `} as const`):

```ts
  // Opacity overlays (sanctioned: alpha composites of pure black/white/lime — no brand-drift risk)
  blackA06: 'rgba(0,0,0,0.06)',
  blackA08: 'rgba(0,0,0,0.08)',
  blackA14: 'rgba(0,0,0,0.14)',
  blackA40: 'rgba(0,0,0,0.4)',
  limeA15: 'rgba(231,254,85,0.15)',
```

- [ ] **Step 2: Emit them as `@theme` utilities in `css.ts`**

In `buildThemeCss()`, add (with the other `--color-*` lines):

```ts
    `  --color-black-a06: ${colors.blackA06};`,
    `  --color-black-a08: ${colors.blackA08};`,
    `  --color-black-a14: ${colors.blackA14};`,
    `  --color-black-a40: ${colors.blackA40};`,
    `  --color-lime-a15: ${colors.limeA15};`,
```

Add a pin in `tokens.test.ts` (generated-CSS block):

```ts
    expect(css).toContain('--color-lime-a15: rgba(231,254,85,0.15);')
```

Run: `pnpm --filter @expense-tally/tokens test` → PASS. Then `pnpm --filter web gen:tokens` and confirm `--color-lime-a15` is in `tokens.generated.css`.

- [ ] **Step 3: Add the optional header to `AreaChart`**

Extend `area-chart.tsx` props with `title?`, `headerIcon?: IconName`, `headerActions?: React.ReactNode`. When `title` is set, render the source header row above the value (WEB.dc.html:126–131): a 44px circle with 1.5px `border-black-a40` holding `headerIcon` (default `hand-coins`), the title (18/600), a spacer, then `headerActions` (the caller passes two circular buttons — calendar on `bg-black-a06`, arrow-up-right on white). Keep the chart fully backward-compatible (no header when `title` absent). Verify with `pnpm --filter web build`.

- [ ] **Step 4: Pathname-driven Topbar title**

Make `topbar.tsx` (already `'use client'`) compute its title from `usePathname()`: match against `NAV_ITEMS` + `SETTINGS_ITEM` (from `nav-config`) by `href` prefix; fall back to the passed `title` prop or "Dashboard". Keep `subtitle` optional. In `(app)/layout.tsx`, keep rendering `<Topbar />` (no title prop needed now). Confirm each route shows the right title. `pnpm --filter web typecheck && build`.

- [ ] **Step 5: Add `fetchBudgetsWithSpend` to `queries.ts`**

Add a fetcher that reads the user's budgets and computes spend per budget for a period, reusing `@expense-tally/core` budget math (mirror the mobile `lib/budgets.ts` shape). Complete code:

```ts
import { spentForBudget, budgetProgress, type Budget } from '@expense-tally/core'

export interface BudgetRow {
  id: string
  category_id: string | null
  categoryName: string
  limitMinor: bigint
  spentMinor: bigint
  pct: number
  currency: string
}

/**
 * Fetch the user's budgets and compute spend for the given period.
 * RLS-scoped. Uses core budget math (pure bigint). Returns [] if none.
 */
export async function fetchBudgetsWithSpend(period: Period): Promise<BudgetRow[]> {
  const supabase = await createServerSupabase()
  const [{ data: budgetData }, expenses, currency, categoriesMap] = await Promise.all([
    supabase.from('budgets').select('*'),
    fetchExpensesInRange(period.from, period.to),
    fetchHomeCurrency(),
    fetchCategoriesMap(),
  ])
  const budgets = (budgetData ?? []) as Budget[]
  const dashExpenses = expenses.map((e) => ({
    merchant: e.merchant,
    amount_minor: BigInt(e.amount_minor),
    currency: e.currency,
    spent_on: e.spent_on,
    category_id: e.category_id ?? null,
  }))
  return budgets.map((b) => {
    const spentMinor = spentForBudget(dashExpenses, b, currency)
    const limitMinor = BigInt(b.limit_minor)
    return {
      id: b.id,
      category_id: b.category_id ?? null,
      categoryName: b.category_id ? (categoriesMap.get(b.category_id) ?? 'Uncategorized') : 'Overall',
      limitMinor,
      spentMinor,
      pct: budgetProgress(spentMinor, limitMinor),
      currency,
    }
  })
}
```

> Verify the exact `@expense-tally/core` budget export names (`spentForBudget`, `budgetProgress`, `Budget`) against `packages/core/src/budgets.ts` and the `budgets` table columns (`limit_minor`, `category_id`) via `packages/core/src/database.types.ts`; adjust names to match if they differ, and note any adjustment in your report.

- [ ] **Step 6: Typecheck + build + stage**

Run: `pnpm --filter web typecheck && pnpm --filter web build`. Expected: pass. Then `git add packages/tokens apps/web/src/app/tokens.generated.css apps/web/src/components/charts/area-chart.tsx apps/web/src/components/topbar.tsx "apps/web/src/app/(app)/layout.tsx" apps/web/src/lib/queries.ts` (staged only — do NOT commit).

---

## Task 2: Dashboard — rebuild to the mockup layout with live data

**Files:**
- Modify: `apps/web/src/app/(app)/dashboard/page.tsx`
- Maybe create: `apps/web/src/components/dashboard-tabs.tsx` (client period tabs)
- Reference: `WEB.dc.html` dashboard lines 92–196 (greeting + Weekly/Monthly/Yearly tabs 96–103; stat tiles 106–122; area chart 125–144; recent transactions 147–153; budget gauge 159–177; top categories 180–187; AI card 190–195).

**Interfaces:**
- Consumes: `fetchExpensesInRange`, `fetchHomeCurrency`, `fetchCategoriesMap`, `fetchBudgetsWithSpend`, `resolvePeriod` (queries); `periodTotals`, `spendByCategory`, `spendOverTime`, `formatMinor` (core); `AreaChart`, `BudgetGauge`, `CategoryBars`, `DataTable`, `SegmentedTabs`, `Badge`, `Icon`, `Button`.

- [ ] **Step 1: Rebuild the page** reproducing the source two-column dashboard (left: greeting + period tabs, 3 stat tiles, AreaChart, Recent Transactions DataTable; right rail: BudgetGauge, CategoryBars, AI card). Wire live data per D-W2:
  - Greeting "Hello {firstName}! 👋" from the session user (real). Period tabs Weekly/Monthly/Yearly — a client `SegmentedTabs` that maps to period query params (reuse `resolvePeriod`/`PeriodPicker` logic; Weekly/Monthly/Yearly set the from/to range). If a range isn't trivially derivable, wire Monthly to the current behavior and mark Weekly/Yearly as also setting ranges — keep it real.
  - Stat tiles (source 106–121): **Total Expenses** = `formatMinor(periodTotals.homeTotalMinor)` with a trend Badge if computable else omit the badge; **Categories** = distinct category count (live); **This Week** (lime tile) = current-week total (live; compute a week range) — if not trivially available, use the period total and relabel truthfully. Icon circles + trend badges per source.
  - `AreaChart` (source 125–144): pass `spendOverTime` series + `title="Expense Overview"`, `headerIcon="hand-coins"`, and `headerActions` (calendar + arrow-up-right circular buttons) using the Task-1 header slot. Value = period total.
  - Recent Transactions `DataTable` (source 147–153): the latest N expenses (merchant w/ icon tile, category, date, amount right-aligned). "See all" links to `/expenses`.
  - `BudgetGauge` (source 159–177): from `fetchBudgetsWithSpend` — overall spent vs total budget. "Committed" has no V1 source: render the gauge from real spent/remaining and treat the committed wedge as a documented placeholder (e.g. 0 or omit). Legend Spent/Remaining live; if no budgets exist, show an empty/placeholder gauge state.
  - `CategoryBars` (source 180–187): top categories from `spendByCategory` (label + pct), powder-blue card, "Top Categories" title inside the card.
  - AI card (source 190–195): **placeholder** — literal "Ask Sundae AI" copy + lime "Start a chat" button that is a no-op/points to the 2c `/ai` route. Clearly non-live.
  - Preserve CSV export (keep the existing `/dashboard/export` link, styled as a header action or button).
- [ ] **Step 2: Empty state** — keep a graceful zero-data state (no expenses → zeroed tiles + empty chart/table copy), reusing the existing empty-state intent.
- [ ] **Step 3: Typecheck + build.** Run `pnpm --filter web typecheck && pnpm --filter web build`. Expected: pass.
- [ ] **Step 4: Live-read smoke (if creds available).** Confirm the dashboard renders real seeded data without error (as Phase 4B did). If not runnable here, note it. Stage (no commit).

> State in your report exactly which widgets are live vs placeholder, and how Weekly/Monthly/Yearly map to ranges.

---

## Task 3: Expenses — list, table (DataTable), detail, duplicates

**Files:**
- Modify: `apps/web/src/components/expenses-table.tsx`, `apps/web/src/app/(app)/expenses/page.tsx`, `apps/web/src/app/(app)/expenses/[id]/page.tsx`, `apps/web/src/app/(app)/expenses/duplicates/page.tsx`
- Reference: `WEB.dc.html` data table lines 256–262 (header cream, row h52, lime checkbox select, columns) + expenses list anatomy.

**Interfaces:**
- Consumes: `DataTable`, `SearchInput`, `SelectField`, `Button`, `Badge`, `Icon`; existing `resolvePeriod`, `fetchExpensesInRange`, filters/sort logic.

- [ ] **Step 1: Migrate the expenses table.** Re-express `ExpensesTable` using the `DataTable` component anatomy (cream header, h52 rows, dividers). Preserve: sort links (date/amount), origin badge (map to `Badge` variants), needs-review indicator, row → `/expenses/[id]` links, empty state, the merchant/category/date/amount columns. Selection checkboxes may be shown (visual, per source) but are not required to be functional in 2b unless trivial — state your choice.
- [ ] **Step 2: Reskin the expenses list page** (`expenses/page.tsx`): keep ALL behavior (period picker, merchant search, category filter, sort, row cap notice, duplicates link, CSV export). Restyle the filter controls to the new primitives (`SearchInput`, `SelectField`, `Button`), the "Possible duplicates" and "Download CSV" to `Button`/`Badge` styling. Do not change the query/filter logic.
- [ ] **Step 3: Reskin expense detail** (`[id]/page.tsx`): read the current file; restyle to new cards/tokens/components, preserving all data, the unmatch action, and any links. (Open the file to see its current structure.)
- [ ] **Step 4: Reskin duplicates** (`duplicates/page.tsx`): read the current file; restyle to new tokens/components, preserving the duplicate-review actions (keep/remove) and their server wiring.
- [ ] **Step 5: Typecheck + build.** `pnpm --filter web typecheck && pnpm --filter web build` → pass. Preserve existing behavior. Stage (no commit).

---

## Task 4: Budget & Goals — NEW screen

**Files:**
- Create: `apps/web/src/app/(app)/budgets/page.tsx`
- Reference: `MOBILE.dc.html` two-up tab lines 266–270 + the mobile `apps/mobile/src/app/budgets.tsx` for feature shape; `WEB.dc.html` budget gauge + category bars.

**Interfaces:**
- Consumes: `fetchBudgetsWithSpend`, `resolvePeriod` (queries); `formatMinor` (core); `SegmentedTabs`, `BudgetGauge`, `CategoryBars`, `Badge`, `Button`.

- [ ] **Step 1: Build the screen.** Two-tab `SegmentedTabs`: **Categories Budget** (live) and **Financial Goal** (placeholder — V1 has no goals; render a "Coming soon"/preview state, literal copy per D-W1). On the Categories Budget tab: an overall `BudgetGauge` (spent vs total budget from `fetchBudgetsWithSpend`), then per-budget progress rows (`CategoryBars`-style, one per budget, colored by threshold state — reuse the mobile budgets threshold semantics: under/approaching/over). Show a stat card with total budget + count. If the user has no budgets, an empty state inviting them to add one (the create/edit flow itself can be deferred/placeholder in 2b — state your choice; the mobile app owns the interactive budget-sheet, and V1 web may just display).
- [ ] **Step 2: Nav parity.** The sidebar already links "Budget & Goals" → `/budgets` (Phase 2a). Confirm the route now resolves (no 404).
- [ ] **Step 3: Typecheck + build** → pass. Live-read smoke if creds available. Stage (no commit).

> State whether web budget create/edit is implemented or display-only in 2b (display-only is acceptable — the mobile app is the primary budget editor; note it clearly).

---

## Task 5: Settings — reskin

**Files:**
- Modify: `apps/web/src/app/(app)/settings/page.tsx`
- Reference: new tokens/components; forms section anatomy from `MOBILE.dc.html:381–416`.

- [ ] **Step 1: Reskin** all sections (Profile, Receipt forwarding, Categories with add/rename/archive/unarchive, Integrations: QuickBooks stub + Bank connections) to the new cards/tokens/primitives. **Preserve every server action** (`addCategory`/`renameCategory`/`archiveCategory`/`unarchiveCategory`) and the `revalidatePath` calls exactly. Restyle inputs to the new field style, buttons to `Button`, status chips to `Badge`, keep `CopyButton`.
- [ ] **Step 2: Typecheck + build** → pass; category CRUD still works (the server actions are unchanged). Stage (no commit).

---

## Task 6: Sign-in — reskin

**Files:**
- Modify: `apps/web/src/app/sign-in/page.tsx`
- Reference: `WEB.dc.html` cover/brand + buttons/inputs; standalone (NOT in `(app)`).

- [ ] **Step 1: Reskin** the sign-in card to the new visual language: cream page bg, white card with the wordmark (lime wallet tile + "Expense Tally"), the email/password fields in the new input style, the Sign in `Button variant="primary"` and Create account `Button variant="secondary"`, error alert styled with tokens. **Preserve the `signIn`/`signUp` `formAction` wiring and the `error` searchParam handling exactly.**
- [ ] **Step 2: Typecheck + build** → pass; auth flow unchanged. Stage (no commit).

---

## Self-Review

**Spec coverage:**
- Dashboard mockup layout + live data (D-W2) → Task 2 ✓
- Expenses list/table/detail/duplicates migration → Task 3 ✓
- NEW Budget & Goals screen → Task 4 ✓
- Settings reskin (server actions preserved) → Task 5 ✓
- Sign-in reskin (auth preserved) → Task 6 ✓
- Enablers (overlay tokens, AreaChart header, Topbar title, budgets query) → Task 1 ✓
- Literal copy incl "Ask Sundae AI" (D-W1) → Task 2 ✓
- Behavior preservation (auth/CSV/filters/sort/duplicates/category CRUD) → Tasks 3/5/6 constraints ✓

**Placeholder scan:** Data-layer additions (`fetchBudgetsWithSpend`) and token additions are complete code. Screen reskins reference the exact `WEB.dc.html` source lines + the current file (in repo) + explicit preserve-behavior checklists — the implementer reads both. Aspirational bits (AI card, Financial Goal tab) are explicitly placeholder with literal copy. No TBD.

**Type consistency:** `BudgetRow`/`fetchBudgetsWithSpend` names consistent across Task 1 (def) and Tasks 2/4 (consumers). `AreaChart` new props (`title`/`headerIcon`/`headerActions`) consistent between Task 1 (def) and Task 2 (use). `IconName` from Phase 2a reused.

**Two items surfaced for implementer decisions (defaults given, confirm in report):** DataTable selection checkboxes functional vs visual-only on the Expenses table (Task 3 Step 1); web budget create/edit implemented vs display-only (Task 4 Step 1).

**Deferred-from-2a polish folded in:** overlay tokens (Task 1 Step 1–2), AreaChart header slot (Task 1 Step 3), Topbar title (Task 1 Step 4). The DataTable 18px-radius nit and remaining Minors remain backlog (not blocking; can be a 2c cleanup).
