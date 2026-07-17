# Design System — Sub-project 2: Web Design System (`apps/web`)

**Date:** 2026-07-16
**Status:** Design — awaiting user review
**Source of truth:** `Expense Tally Design System/Expense Tally Web Design System.dc.html` (read line-by-line 2026-07-16), on the shared tokens from sub-project 1 (`@expense-tally/tokens`).
**Depends on:** Sub-project 1 (Foundations) — COMPLETE. Tokens, Tailwind `@theme`, `--et-*` vars, and Urbanist/JetBrains Mono fonts are already wired.

## Context

Sub-project 1 rebound the token layer. This sub-project rebuilds `apps/web`'s **UI** to the new design language 1:1: the sidebar app-shell, the migrated real screens, the aspirational placeholder screens, all desktop components, and a browsable reference route. Components are rebuilt **in place** in `apps/web/src/components/` (the chosen architecture — no shared `packages/ui`), following the existing component conventions (`sidebar.tsx`, `stat-card.tsx`, `donut.tsx`, `nav-item.tsx`, etc.).

Charts stay **hand-rolled SVG with no charting dependency** (established in decision #21; the mockup's charts are SVG hatch/gauge treatments that reproduce directly).

## Approved decisions (this sub-project)

- **D-W1 — Literal mockup copy (supersedes docs/design-system.md fidelity rule #2).** Per user direction 2026-07-16, reproduce the mockup's copy verbatim, including the AI card "Ask Sundae AI", nav "AI Assistant", and the sample identity "Robert Fox / robert@tally.co" where the mockup shows sample chrome. This reverses the earlier "copy is ours / no Sundae" rule for the 1:1 build. *Open item: if "Sundae" (or other kit copy) is third-party branding, a trademark/usage check is warranted before public launch — logged, not blocking.*
- **D-W2 — Dashboard: adopt mockup layout, wire real data where a V1 metric exists.** Live: Total Expenses, Categories count, Recent Transactions, spend-over-time (area chart), Top Categories, budget usage (gauge). Placeholder (clearly non-live): the AI card CTA, and any widget with no V1 data source. The existing CSV export capability is preserved.
- **D-W3 — Sample identity source (user-confirmed 2026-07-16, option A).** The **live app-shell** user chip shows the **real signed-in user** (name/email/avatar initial from the session). **Static/reference surfaces** (the `/design-system` gallery and any placeholder screen) keep the mockup's literal sample identity ("Robert Fox / robert@tally.co", lime "R" avatar). This is the one scoped exception to D-W1's literal-copy rule.

## Goals

- `apps/web` reads as the mockup at 1440 desktop density: sidebar shell, dashboard, tables, charts, components — pixel-faithful anatomy on the new tokens.
- Every desktop component from the `.dc.html` exists as a reusable, independently-testable React component.
- Aspirational surfaces (Reports, Cards, AI Assistant, global search, notifications) exist as navigable placeholder UI (1:1 visuals, non-live data clearly marked).
- A `/design-system` route renders the component gallery for ongoing fidelity verification.
- No regression to existing real behavior (auth, queries, CSV export, duplicates, filters).

## Non-goals

- New backend/data features for aspirational screens (Reports analytics, Cards storage, AI chat) — placeholders only.
- Mobile (sub-project 3).
- Committing (user controls commits; project is in no-commit mode on master).

## Internal decomposition (each phase → its own plan → its own SDD cycle)

### Phase 2a — App-shell, primitives, and the reference route
The foundation the screens compose from.

- **App shell** (`apps/web/src/app/(app)/layout.tsx` + components):
  - **Sidebar** (264px, white, 1px `--et-border` right edge): wordmark (lime 38px wallet tile + "Expense Tally" 20/700); `MENU` eyebrow; nav items — Dashboard, Expenses, Budget & Goals, Reports, Cards, AI Assistant — active = black `#1A1A1A` pill 14-radius white text, idle = `navIdle #4A4A42` 15/500 with a 19px Lucide icon; bottom group = Settings item + user chip (cream 16-radius card, lime 40px avatar "R", "Robert Fox" / "robert@tally.co" ellipsized, chevron-right).
  - **Topbar**: page title (22/600) + subtitle (13 muted); flex spacer; search pill (white 1px border, 260px, search icon + "Search transactions"); notification bell (46px white circle 1px border, bell icon, lime 8px dot w/ white ring); "Add Expense" button (`#2B2B2B` pill, plus icon, 14/600).
- **Primitive components** (`apps/web/src/components/ui/`):
  - `Button` — variants `primary` (#2B2B2B), `secondary` (white 1px `#E2E2DA`), `accent` (lime), all pill h48 15/600; optional leading Lucide icon.
  - `SegmentedTabs` — cream track, active `#2B2B2B` pill; controlled `value`/`onChange`.
  - `SearchInput`, `SelectField` (cream, chevron-down), `AmountField` (white, focus 1.5px `#1A1A1A` border, lime caret block).
  - `Badge` — `trend` (positive/alert/black), `tooltip` (black / white-shadow / positive), `percent`.
  - `Avatar` — lime/powder/black, initials.
  - `Icon` — Lucide wrapper (stroke 1.8, sizes from `icons.sizes`); ensures `lucide-react` usage (add dep) rather than the CDN script the `.dc.html` used.
  - `DataTable` — header bg cream, row h52, 1px `#F0F0E8` dividers, columns `40px 2fr 1fr 1fr 1fr` (select checkbox / merchant / category / date / amount-right); lime 18px checkbox with black check on select; generic over row shape.
- **Charts** (`apps/web/src/components/charts/`, hand-rolled SVG):
  - `AreaChart` — lime card, dark-hatch band between two smoothed lines, dot markers, focus line + white tooltip pill, weekday axis. Driven by a series prop.
  - `BudgetGauge` — semicircle wedge gauge (three wedges, vertical-hatch estimate wedge, wedge labels + positive pill), reusing the `renderVals` geometry from the `.dc.html` `<script>` (ported to a TS helper). Legend rows (Spent/Committed/Remaining).
  - `CategoryBars` — labeled horizontal progress bars (powder-blue card variant) — the Top Categories widget.
  - (Bar chart with olive hatch + active black bar and the segmented distribution gauges live in the mobile file; the web Reports placeholder in 2c reuses `BudgetGauge`/`CategoryBars` and a ported `BarChart`.)
- **Reference route** `apps/web/src/app/design-system/page.tsx` (outside the `(app)` auth shell, or gated per existing auth — default: same auth as app, standalone layout): renders the component gallery — the cover, the app-shell preview, and each component group (buttons, tabs, inputs, badges, data table, charts) — reproducing the `.dc.html` "Web Components" section for side-by-side fidelity checks.

**Testing 2a:** component render tests where logic exists (DataTable selection, SegmentedTabs control, BudgetGauge geometry helper unit test against known angles); `pnpm --filter web typecheck` + `build`; visual check of `/design-system`.

### Phase 2b — Migrate the real screens
Reskin + relayout the built screens onto the shell and primitives, preserving all existing behavior (auth, queries, CSV, filters, duplicates).

- **Dashboard** (`(app)/dashboard`): rebuild to the mockup layout per D-W2 — greeting + Weekly/Monthly/Yearly segmented (wired to the existing period picker where backed), 3 stat tiles (Total Expenses [live], Categories [live], This Week/lime [live or placeholder]), `AreaChart` (live spend-over-time), Recent Transactions `DataTable` (live), right rail: `BudgetGauge` (live budget usage), `CategoryBars` (live top categories), AI card (placeholder CTA). Preserve CSV export as a control.
- **Expenses** (`(app)/expenses` + `[id]` + `duplicates`): reskin the table to `DataTable` anatomy; keep filters, detail, duplicates, CSV. Selection checkboxes per mockup.
- **Budget & Goals** (`(app)/budgets`, nav renamed to "Budget & Goals"): existing budgets restyled; two-tab `SegmentedTabs` (Categories Budget [live] / Financial Goal [placeholder — no V1 goals feature]).
- **Settings** (`(app)/settings`): restyle to new tokens/components.
- **Sign-in** (`/sign-in`): restyle to new tokens (buttons, inputs, cream/lime).

**Testing 2b:** existing behavior preserved (typecheck + build; live-read smoke on dashboard/expenses as in Phase 4B); no query/logic changes beyond presentation.

### Phase 2c — Aspirational placeholders + chrome
1:1 visuals, non-live data clearly marked.

- **Reports** (`(app)/reports`): static analytics page using `BudgetGauge` (User-Satisfaction/Distribution style segmented gauges), `CategoryBars`, ported `BarChart`, and the before/after comparison — mock data, labeled non-live.
- **Cards** (`(app)/cards`): the saved-card/list-row anatomy from the mobile kit adapted to desktop (Mastercard/Visa rows, selection radios) — placeholder; note we never store card numbers (reuse anatomy for display only).
- **AI Assistant** (`(app)/ai`): chat shell with the black AI card / prompt affordance; literal "Ask Sundae AI" copy per D-W1 — placeholder, no live model.
- **Global search**: topbar search opens a placeholder search surface (over expenses if trivially live, else placeholder).
- **Notifications**: bell opens a placeholder notifications panel; the lime dot reflects a static unread state.

**Testing 2c:** navigable, typecheck + build clean; placeholders clearly non-live; nav covers all seven items.

## Architecture & boundaries

- **Routing:** new routes under the existing `(app)/` auth group (`reports`, `cards`, `ai`); `design-system` standalone. Uses the Next 16 conventions already in the app (`proxy.ts` middleware stays — do NOT rename). Per `apps/web/AGENTS.md`, check `node_modules/next/dist/docs/` before using unfamiliar Next APIs.
- **Component isolation:** each primitive/chart is one file, one responsibility, typed props, no cross-imports beyond tokens + `Icon`. A screen composes primitives; it does not re-implement them. Files stay focused (split a screen's sections into local components if a file grows large).
- **Icons:** replace the `.dc.html`'s CDN `lucide` script with the `lucide-react` package (add dependency) via the `Icon` wrapper, so icons are SSR-safe and tree-shaken.
- **Data:** real screens use the existing `lib/queries.ts` + server components/actions; no new data layer. Placeholders use local mock constants, clearly named `MOCK_*`.

## Data flow

Tokens (Tailwind `@theme` + `--et-*`) → primitives/charts → screens. Real screens pull live data through the existing query layer; placeholders read local `MOCK_*` constants. One-way; presentation only.

## Error handling / edge cases

- Empty states for live widgets (no expenses → zeroed tiles, empty table copy) — reuse existing empty-state patterns.
- `BudgetGauge`/`AreaChart` must render with zero/one data point without NaN geometry (guard the ported `renderVals`).
- Aspirational placeholders must never appear live: label them (e.g. a "Preview" chip) so they aren't mistaken for real data.
- Auth: new `(app)` routes inherit the existing session gate; `design-system` follows the same.

## Testing strategy

- Unit: `DataTable` selection, `SegmentedTabs`, `BudgetGauge` geometry helper (ported `renderVals`, asserted against known wedge angles), `Button`/`Badge` variant class output.
- Integration: `pnpm --filter web typecheck` + `build` after each phase; live-read smoke on Dashboard/Expenses (as Phase 4B did).
- Fidelity: `/design-system` route compared against the `.dc.html` gallery.
- No device/browser automation required; visual verification via the reference route + build.

## Units & boundaries (isolation check)

- `components/ui/*` — one primitive per file; consumed by name; deps = tokens + `Icon`.
- `components/charts/*` — one chart per file; deps = tokens; pure props → SVG.
- `app/(app)/layout.tsx` + `components/sidebar.tsx` + `components/topbar.tsx` — the shell; deps = nav config + primitives.
- screens under `app/(app)/*` — compose primitives/charts + (real screens) `lib/queries`; each screen readable without opening a primitive's internals.

## Open items

- D-W1 branding/trademark check for literal kit copy ("Sundae") before public launch (logged, non-blocking).
- Remote `claude_design` MCP verification still pending user `/design-login` (local export authoritative).
- Whether the Weekly/Monthly/Yearly dashboard toggle is fully backed by V1 period data or partially placeholder — resolved per-widget at 2b implementation against `lib/queries` capabilities.
