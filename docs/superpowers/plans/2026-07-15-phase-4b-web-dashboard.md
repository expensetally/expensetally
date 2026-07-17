# Phase 4B: Web Dashboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox (`- [ ]`) steps.

**Goal:** Turn the bare web app (sign-in + shell) into the "view & manage" surface: a rich Dashboard (spend-by-category donut, spend-over-time bars, top merchants, date/category filters, CSV export), an Expenses table (filter/sort/search/export), an Expense detail, and a Settings shell — all reading the live Supabase data (RLS-scoped), styled in the Finly identity at desktop density.

**Architecture:** Pure dashboard aggregation in `packages/core` (spend-by-category, spend-over-time, top merchants, period totals, CSV) — TDD, shared by web now and reusable later. Next.js App Router pages under a shared authenticated shell (left sidebar + period context). Charts are hand-rolled SVG (donut arcs, bars) — zero charting dependency, full palette control. Server Components fetch via the existing `@supabase/ssr` server client; interactive filters via a client component + URL search params.

**Tech Stack:** Next.js 16 (App Router) + `@supabase/ssr`, `@expense-tally/core` (aggregation + `formatMinor`), Tailwind v4, hand-rolled SVG. No new deps.

## Global Constraints
- **🚫 NO GIT COMMITS without explicit user permission.**
- No new dependencies (no charting lib) — hand-roll SVG. If something seems to need a dep, stop and ask.
- Design tokens from `apps/web/src/app/globals.css` (`--et-bg` #f2f3e8, `--et-surface` #fbfcf8, `--et-ink` #171717, `--et-pill` #080807, `--et-accent` #e7fe55, `--et-accent-deep` #d3e84d, `--et-info` #bee7eb, `--et-muted` #6f7168). Add chart palette tokens as needed (derive from these). Follow design-system.md §2 (translated to desktop density) + ux-research.md Flow 4. Copy is ours, plain-spoken.
- Money: display via `formatMinor(BigInt(row.amount_minor), currency)`; aggregate as bigint. **Multi-currency (decision #2): never blend currencies** — totals/charts are in the user's `home_currency`; foreign-currency spend is shown as a separate "+ N in other currencies" line, never converted.
- Auth: every page is under the authenticated shell; unauthenticated → `/sign-in` (middleware already does this; pages also guard via `getUser()`).
- RLS scopes all reads to the current user — never pass a user_id filter that could be spoofed; rely on RLS + `getUser()`.
- CSV export stays available (free tier, §7). PDF/reports are Phase 5 — not here.
- Reports/approval concepts stay absent.
- Accessibility: semantic headings, table semantics, `aria-label`s on icon controls, sufficient contrast on lime/cream (darken muted where needed), keyboard-operable filters.

---

### Task 1: Core dashboard aggregation (TDD)

**Files:** Create `packages/core/src/dashboard.ts`, `packages/core/src/dashboard.test.ts`; modify `index.ts`.

**Interfaces:**
- Consumes: `addMinor` from `./money`, `monthRange`/`filterToMonth` from `./budgets` (reuse), `normalizeMerchant` from `./merchants`.
- Produces (pure; caller passes expenses + the reference period, no Date.now):
  - `type DashExpense = { merchant: string; amount_minor: number; currency: string; spent_on: string; category_id: string | null }`
  - `spendByCategory(expenses, homeCurrency): Array<{ category_id: string | null; totalMinor: bigint; pct: number }>` — home-currency only, desc by total, pct of home-currency total (integer floor)
  - `spendOverTime(expenses, homeCurrency, granularity: 'day'|'month', range: {from,to}): Array<{ bucket: string; totalMinor: bigint }>` — buckets with zero-fill across the range
  - `topMerchants(expenses, homeCurrency, limit=5): Array<{ merchant: string; count: number; totalMinor: bigint }>` — grouped by `normalizeMerchant`, desc by total
  - `periodTotals(expenses, homeCurrency): { homeTotalMinor: bigint; otherCurrencyCount: number }`
  - `toCsv(expenses: Array<Record<string, unknown>>, columns: Array<{key:string; label:string}>): string` — RFC-4180-ish (quotes, escaping)

- [ ] TDD: category grouping + pct floor; foreign-currency exclusion from home totals but counted in `otherCurrencyCount`; spend-over-time zero-fill (empty days/months appear as 0) + day vs month bucketing; topMerchants normalization + limit + tie handling; CSV quoting (commas, quotes, newlines inside a field). Export from index. Full suite + typecheck green. Commit (gated).

---

### Task 2: Web app shell + data layer

**Files:** Create `apps/web/src/components/sidebar.tsx`, `apps/web/src/components/period-picker.tsx`, `apps/web/src/app/(app)/layout.tsx`, `apps/web/src/lib/queries.ts`; move `dashboard/page.tsx` under `(app)/dashboard/`. Modify `globals.css` (chart palette tokens if needed).

**Interfaces:**
- Produces:
  - `(app)/layout.tsx` — authenticated shell: `getUser()` guard; left sidebar (`<Sidebar active>`: Dashboard `/dashboard`, Expenses `/expenses`, Budgets `/budgets`, Settings `/settings`); the content area renders children. Cream bg, surface panels, generous desktop spacing.
  - `<Sidebar>` — active-item styling (black pill), the Expense Tally wordmark, sign-out.
  - `<PeriodPicker>` — This month / Last month / Custom (two date inputs); writes `?from=&to=` to the URL (client component using `useRouter`/`useSearchParams`); a small helper `resolvePeriod(searchParams, now)` in queries.ts returns `{from,to,label}` (server-side default = current month via a passed `now`).
  - `queries.ts` — server helpers using `createServerSupabase()`: `fetchExpensesInRange(from,to)` (expenses joined to category names via a categories map), `fetchHomeCurrency()`, `fetchCategoriesMap()`. RLS-scoped.
- [ ] Verify: `pnpm --filter web typecheck` + `pnpm --filter web build`. Commit (gated).

---

### Task 3: Dashboard page (charts + filters + export)

**Files:** Create `apps/web/src/app/(app)/dashboard/page.tsx` (replaces the shell), `apps/web/src/components/donut.tsx`, `apps/web/src/components/bar-chart.tsx`, `apps/web/src/components/stat-card.tsx`, `apps/web/src/app/(app)/dashboard/export/route.ts` (CSV download).

**Interfaces:**
- Consumes: Task 1 aggregation, Task 2 queries + PeriodPicker.
- Produces:
  - Dashboard: `<PeriodPicker>` on top; a row of stat cards (Total spend in home currency + "+ N in other currencies" when present; expense count); the **centerpiece**: a `<Donut>` of `spendByCategory` (total in the hole) beside a category table (category name, % of spend, amount); a `<BarChart>` of `spendOverTime` (day buckets for a month, month buckets for a range, lime bars); a Top merchants list. A "Download CSV" button linking to the export route with the current `?from=&to=`.
  - `<Donut>` — pure SVG: arcs sized by value, palette from tokens (lime, lime-deep, info, + derived tints), total in center; accessible (`role="img"` + `aria-label` summarizing the breakdown; a visually-hidden data table for screen readers).
  - `<BarChart>` — pure SVG bars with an axis; `aria-label` per bar.
  - `export/route.ts` — a Route Handler: `getUser()` guard, fetch expenses in range, `toCsv(...)`, return `text/csv` with `Content-Disposition: attachment`.
- Empty state: friendly panel when no expenses in the period.
- [ ] Verify: typecheck + build; a live read check (demo user has no data → dashboard renders empty state gracefully; optionally seed a couple expenses via a temp script, screenshot-free assert the queries return, clean up). Commit (gated).

---

### Task 4: Expenses table + expense detail (web)

**Files:** Create `apps/web/src/app/(app)/expenses/page.tsx`, `apps/web/src/app/(app)/expenses/[id]/page.tsx`, `apps/web/src/components/expenses-table.tsx`, `apps/web/src/app/(app)/expenses/export/route.ts`.

**Interfaces:**
- Expenses page: filters (date range via PeriodPicker, category dropdown, text search on merchant — via URL params); a sortable table (date, merchant, category, amount right-aligned, origin badge, needs-review flag); pagination or a sane cap with a note; "Download CSV" (all filtered rows). Rows link to `/expenses/[id]`.
- Expense detail: full record — image (signed URL via `createSignedUrl`) if receipt/matched, all fields, matched transaction info if `origin='matched'`, sync status placeholder (for 4A), category (read; editing can be a simple server action). Keep edits minimal (category change + notes) — bulk edit deferred.
- `expenses/export/route.ts` — CSV of the filtered set.
- [ ] Verify: typecheck + build. Commit (gated).

---

### Task 5: Settings shell (web)

**Files:** Create `apps/web/src/app/(app)/settings/page.tsx`.

- Sections: profile (email, plan), forwarding address (the `inbound_alias@in.expensetally.com` with copy), categories (list + add/rename/archive via server actions), Integrations placeholder (QuickBooks — "Connect" stub wired in 4A; bank connections summary read-only). Plain-spoken. No billing UI yet (4D).
- [ ] Verify: typecheck + build. Commit (gated).

---

### Task 6: Verify + review + wrap-up
- [ ] `pnpm turbo run typecheck test build` green; a live-read smoke (demo user: seed 2–3 expenses in different categories/currencies via temp script, hit the dashboard queries + CSV route logic, assert aggregation matches core, clean up); grep no provider-name leaks.
- [ ] Whole-4B review (aggregation correctness incl. multi-currency non-blending; RLS-safe reads; a11y on charts/tables; CSV escaping; no new deps; token fidelity). Fix Critical/Important.
- [ ] Update decisions.md (charting = hand-rolled SVG; any judgment calls). Commit (gated) + summary. Note: device/browser interaction untested beyond build + server-side reads; a real browser pass is a follow-up.

## Deferred (NOT in 4B)
- Bulk edit on the expenses table (view/filter/export + single-row edit only).
- Web Budgets page + Reports/Export assembly (Budgets exists on mobile; web budgets + reports are Phase 5-adjacent).
- PDF export + report rendering (Phase 5).
- QuickBooks connect action (4A) — Settings has the placeholder seam.
- Billing UI (4D).
