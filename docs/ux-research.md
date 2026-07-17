# UX Research — Mobbin Pattern Findings

Per the build brief (§2): we extract **structural and interaction lessons** from mature expense apps, then implement **our own** design. Nothing here is a visual reference — if a screen we build would be recognizable as a competitor's screen with a different logo, it gets redone.

Research is written per-flow, **before** that flow is built.

---

## Flow 1: Capture → Extract → Review → Save
*Researched 2026-07-14, before Phase 2 (capture loop) build.*

Sources examined: Expensify [creating an expense](https://mobbin.com/flows/96eca170-e2c5-41da-be39-bc51510e7837) and [creating an expense using photo](https://mobbin.com/flows/49a113d4-5959-4b6e-ae99-a4a0a0e917c3) (iOS), Brex [adding a receipt](https://mobbin.com/flows/47ce9154-2898-4635-ac62-4fbfd306f65c) (iOS), Splitwise [editing a receipt detail](https://mobbin.com/flows/32960404-ae98-480b-bbd8-ac3792e4ae7c) (iOS), plus category-picker screens from [Monarch](https://mobbin.com/screens/e7be783f-9aa9-46d1-9945-7c5e680d793e), [Mint](https://mobbin.com/screens/ff5e87ea-9c98-407e-9343-5de403d21b36), [YNAB](https://mobbin.com/screens/3637dd8b-a3dd-4d50-80f9-6e6e73e14f8d), and [Revolut](https://mobbin.com/screens/04938c51-b30a-4b6f-ab6e-36f2dfb01307).

### Pattern 1 — Extraction never blocks the user

Expensify's photo flow saves the expense **immediately** after capture; scanning fills fields in asynchronously. When extraction fails, the failure is visible and actionable in the expense list: an orange indicator with "Review required — receipt scanning failed, enter details manually," and per-field states like "Missing amount."

**Lesson:** latency is communicated through *state on the record*, not through a spinner the user must wait out. The receipt is safe the instant the shutter fires; everything after that is refinement.

**Our implementation:**
- Interactive single capture: shutter → optimistic upload → review screen appears when extraction returns (typically seconds). The user can leave at any point; the expense lands in the list marked *needs review*.
- Batch, email, and offline captures never show a review screen at capture time — they create expenses directly, flagged *needs review* when any field is low-confidence.
- Failed extraction = a visible, explained state on the expense, never a lost capture.

### Pattern 2 — Camera chrome: three controls, no more

Both Expensify and Brex reduce the capture screen to gallery-import (left), shutter (center), flash (right), full-bleed viewfinder. Brex adds the batch pattern: the shutter accumulates captures and a **"Done" control carries a count badge** (e.g. ①), so batch mode isn't a separate mode — it's just pressing the shutter more than once.

**Lesson:** batch capture as accumulation, not a mode switch. Count badge communicates queue state at a glance.

**Our implementation:** Capture is the app's **landing screen** (unlike Expensify, where capture hides behind a chat-style inbox and a + FAB — see anti-patterns). Controls: gallery import, shutter, flash, plus a thumbnail stack with count that navigates to review. Edge-detection/auto-crop runs live via the native `DocumentScanner`.

### Pattern 3 — Permission priming before the OS dialog

Expensify shows a friendly illustrated explainer ("camera access is required to take pictures of receipts") with a single Continue button *before* triggering the iOS permission dialog.

**Our implementation:** same structure — one priming screen in our own voice and visual style, shown once, before the OS prompt. Since Capture is our landing screen, this doubles as first-run onboarding.

### Pattern 4 — Review screen: image on top, few rows, one CTA

Expensify's confirm screen: receipt image preview on top, a short list of tappable rows below, one full-width primary button. Brex's detail view marks absent required fields explicitly in red ("Missing"). Splitwise demonstrates line-item interaction (tap item rows on the receipt) — relevant later, not for V1's fast path.

**Lesson:** the review screen is a *confirmation*, not a form. The eye goes: image → fields that need attention → save.

**Our implementation:**
- Order: merchant → total → date → category → (collapsed: tax, currency, line items, notes/tags/billable).
- Low-confidence fields get an amber highlight + dot so attention lands exactly where checking is needed — Brex's "Missing" in red reads as policy enforcement; ours is a *assist*, so amber, not red.
- Single CTA: Save. No workspace, no report assignment, no submit-to anything.

### Pattern 5 — Category picker: suggestions before taxonomy

Mint puts a "Top recommendations" section above "Other expenses." Monarch is a searchable grouped list. Revolut uses one-tap chips. YNAB opens search-focused with inline "New Category."

**Lesson:** the full taxonomy is the fallback, not the front door. One tap should cover the common case.

**Our implementation:** bottom sheet with (1) a chip row of recent/frequent categories — one tap picks and closes; (2) search field; (3) grouped full list; (4) inline "new category." The auto-categorized value is pre-selected, so the picker only opens on disagreement.

### Anti-patterns (deliberate divergence)

- **Capture behind an inbox.** Expensify lands on a chat-style inbox; capture is 2–3 taps deep behind a + FAB and a Manual/Scan/Distance tab switch. For an audience of one, capture *is* the app — it's our landing screen, zero taps deep.
- **Team concepts leaking into capture.** Expensify's confirm screen carries "Submits to Alex Smith's Workspace" and a Report row. Nothing on our review screen references anyone but the user.
- **Numpad-first manual entry** (Expensify's big "$0" numpad) is a nice touch we adopt for Manual Entry, but manual entry stays secondary to camera — a small affordance on the capture screen, not a tab of equal weight.

---

## Flow 2: Expenses List (density, grouping, states)
*Researched 2026-07-15, before Phase 2B (capture UX) build.*

Sources examined: [Mercury transactions](https://mobbin.com/screens/a7432ddf-83b9-4ca1-b451-1704f18afe41) and [with pending/failed states](https://mobbin.com/screens/628c4fb3-1ede-432f-be42-0d6dfd29d9c9), [Hyundai Card recent activity](https://mobbin.com/screens/e9132299-d4b0-446d-b4a9-10763d9aa761), [Wise activity](https://mobbin.com/screens/62ecd9e8-86a2-4d2b-8d67-678e1693356c) and [filtered variants](https://mobbin.com/screens/36ef1a77-b3dc-42a0-8fff-220a5714f74f) (iOS).

### Pattern 6 — Date-section grouping with relative headers
Every strong list groups rows under date headers ("Today", "Yesterday", then absolute dates). Rows stay two-line: primary (merchant) + secondary (method/category), amount right-aligned. **Ours:** sections by `spent_on` (Today/Yesterday/absolute), row = category dot + merchant + category name, amount right in `formatMinor`.

### Pattern 7 — Processing/attention states live inline as badges
Mercury renders Pending and Failed as small tinted badges inside the row — the list itself is the status surface (consistent with Flow 1's "state on the record"). **Ours:** `Processing…` (extraction running), `Needs review` (lime badge — our attention color, tap → review screen), `Failed` with plain-language explanation on the detail view.

### Pattern 8 — Period total above the list; filters as a chip row
Hyundai Card leads with the period's total spend before any rows — an at-a-glance answer. Wise/Mercury put search + filter chips in one horizontal row. **Ours (V1 scope):** month total header (home_currency only per decision #2); search + category filter chips; deeper filtering waits for the web table.

### Anti-patterns
- Mercury's five-icon bank nav and Wise's multi-currency balance chrome don't apply — audience-of-one, capture-first.
- No infinite unsectioned feeds: date sections keep tax-time scanning possible.

---

## Flow 3: Budgets (progress, thresholds, over-budget)
*Researched 2026-07-15, before Phase 3D build.*

Sources examined: [Mint October budgets](https://mobbin.com/screens/09b423cf-4152-4ba1-a2fb-148055a16928), [Origin breakdown & budget](https://mobbin.com/screens/413f86df-ddd9-4956-8dfa-515256bd949d), [Copilot categories](https://mobbin.com/screens/97817e4a-1922-4094-b6bb-0c5b8478f853), [YNAB plan](https://mobbin.com/screens/08f77ff0-b724-48a8-8986-0a9da5143d00) (iOS). The visual identity is still governed by the Finly kit (design-system.md §4, screen 3 → Budgets: stat card + category bars); these sources inform interaction only.

### Pattern 9 — Period total on top, per-budget rows below
Mint leads with the month's headline ("$3,303 Left · $206 of $3,508 spent") then lists per-category rows. Each row: name (left), a **"$X left" / "$X over"** status (right), a thin progress bar, and the raw "$spent of $limit" beneath. **Ours:** a stat card (total budget + budget count, per design-system) then a row per budget with a progress bar and a remaining/over label.

### Pattern 10 — Over-budget flips color, not just fills the bar
Mint renders under-budget bars green and the over-budget row's bar/label in pink/red ("$40 over"). The bar communicates state by color, the label by number. **Ours:** under = accent-deep lime fill; approaching (≥ alert_threshold_pct) = amber; over (≥100%) = error red + "$X over". The threshold is per-budget (`alert_threshold_pct`, default 80).

### Pattern 11 — Inline edit affordance per budget; one add action
Mint/Copilot put a pencil on each row and a single "+" / "Add a category" to create. Copilot separates a total ring from the category list. **Ours:** tap a budget row → edit sheet (amount, category-or-overall, threshold); one "New budget" pill. Free plan caps at one budget (server-enforced) — the add action shows an upgrade hint when a free user already has one.

### Anti-patterns
- No income/"ready to assign"/zero-based envelope model (YNAB, Mint income rows) — we track spend against limits, not allocate income.
- No fund/snooze/rollover mechanics — a budget is a monthly limit with a progress read, nothing more in V1.

---

## Flow 4: Web Dashboard (composition, filters, charts)
*Researched 2026-07-15, before Phase 4B build.*

Sources examined: [Rocket Money spending](https://mobbin.com/screens/b97356ea-e602-4545-bdc9-072d6e36e84a) and [breakdown table](https://mobbin.com/screens/2c672084-8391-462c-b8d1-44fe11646973), [Quicken reports](https://mobbin.com/screens/a751973e-9f31-4c0a-a56b-2af193076536), [YNAB spending breakdown](https://mobbin.com/screens/3c933417-3b9b-47f0-98c9-86699dcbe294), [Monarch dashboard](https://mobbin.com/screens/1ee5019a-8b0d-44d2-a5ee-64a1c4f4139e) (web). Web keeps the Finly identity (design-system.md — cream/lime/black) at desktop density; these inform layout only.

### Pattern 12 — Left sidebar nav + period selector on top
Every web finance app: persistent left sidebar (Dashboard / Expenses / Budgets / Reports / Settings) and a period control at the top of the content (Last month / This month / Custom range). **Ours:** left sidebar with our nav; period selector (This month default, plus Last month + custom range) driving every widget.

### Pattern 13 — Donut breakdown is the centerpiece; total in the hole
Rocket Money / Quicken / YNAB all center a category donut with the period **total spend in the center**, beside a category table (name, % of spend, amount; some add a period-over-period change arrow). **Ours (design-system centerpiece):** a donut of spend-by-category with total in the hole (lime + pastel + neutrals from our palette), paired with a category table (category, % of spend, amount via `formatMinor`). Foreign-currency spend listed separately per decision #2 — no FX blending.

### Pattern 14 — Spend-over-time as bars/area above the fold
A per-period bar or area chart of spend over time (by day this month, by month for ranges) sits above or beside the donut. **Ours:** a bar chart (spend per day for a month, per month for a range), hand-rolled SVG in the Finly style (lime bars, hatch texture optional). Zero charting dependency — full palette control.

### Pattern 15 — Top merchants / frequent spend + export
Rocket Money's "Frequent spend" and "Largest purchases", Quicken/YNAB "Export". **Ours:** a Top merchants list (merchant, count, total) and a CSV/PDF export affordance (CSV is free-tier per §7). Filters: date range + category, applied across all widgets.

### Anti-patterns
- No net-worth / income / investments / credit-score modules (Rocket Money, Monarch) — we track business spend, not net worth.
- No account-balance sidebar (YNAB) — an audience-of-one expense view, not multi-account banking.

---

*Research complete for V1 flows. Reports assembly detail (Phase 5) reuses the expenses-table + export patterns above.*
