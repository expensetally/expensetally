# Web Design System — Phase 2c (Aspirational Placeholders + Chrome) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Complete the "everything shown 1:1" web build by adding the aspirational screens the sidebar already links to (Reports, Cards, AI Assistant — currently 404) and the topbar chrome (global search + notifications panel), reproducing the design language 1:1 with clearly-marked non-live/mock data.

**Architecture:** New routes under the `(app)` auth group compose the Phase-2a/2b primitives and charts with local `MOCK_*` constants; each aspirational page carries a small "Preview — sample data" marker so it is never mistaken for live data. The topbar search and bell (currently no-ops) get client overlay panels; search submits to the real `/expenses?q=` route, notifications is a placeholder panel.

**Tech Stack:** Next 16.2.10 (App Router, `proxy.ts` — do NOT rename), React 19.2.4, Tailwind v4, `@expense-tally/tokens`. Components from `@/components/ui` + `@/components/charts`.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-web-design.md`
**Design sources (in repo):** `Expense Tally Design System/Expense Tally Web Design System.dc.html` (`WEB.dc.html`) + `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`).
**Depends on:** Phase 2a (shell/primitives/charts) + 2b (real screens) — COMPLETE.

## Global Constraints

- **NO COMMITS.** No-commit mode on `master`. Implementers leave work in the working tree; never `git commit`/branch. `git add` lines are staged-only reminders.
- **Clearly non-live.** These are placeholders. Mock data lives in local `MOCK_*` constants; each aspirational page shows a small "Preview — sample data" chip/banner. Do NOT wire fake data into any real query path.
- **1:1 fidelity** to the design sources, token utilities only — no raw hex/rgba (overlay tokens exist). Compose existing components; build a new small component only if the design pattern has none.
- **Literal copy (D-W1):** reproduce the mockup's copy verbatim (AI card "Ask Sundae AI", "Start a chat", sample identity "Robert Fox / robert@tally.co", sample merchant/card names). These are reference/placeholder surfaces, so literal sample identity is correct here (D-W3 only requires the *live shell chip* to be the real user — that stays as built in 2a).
- **Never store card numbers.** The Cards page reuses the saved-card row *anatomy* for display only; it is explicitly a mock/preview (our product never stores PANs).
- **Preserve real behavior.** Do not alter the shell auth guard, the real screens, or existing queries. Search navigation reuses the existing `/expenses?q=` filter (real). Notifications is placeholder-only.
- **Verification:** `pnpm --filter web typecheck` + `build` pass after each task; each new route resolves (no 404); nav links work.

---

## File Structure

**Created:**
- `apps/web/src/app/(app)/reports/page.tsx` — Reports (analytics preview)
- `apps/web/src/app/(app)/cards/page.tsx` — Cards (preview)
- `apps/web/src/app/(app)/ai/page.tsx` — AI Assistant (chat shell preview)
- `apps/web/src/components/preview-banner.tsx` — small shared "Preview — sample data" marker
- `apps/web/src/components/topbar-search.tsx` — client search overlay
- `apps/web/src/components/topbar-notifications.tsx` — client notifications panel
- (optional) `apps/web/src/components/charts/comparison-bars.tsx` — before/after comparison widget if not composable from existing charts

**Modified:**
- `apps/web/src/components/topbar.tsx` — wire the search + notifications overlays into the existing search pill + bell

---

## Task 1: Shared PreviewBanner + Reports page

**Files:**
- Create: `apps/web/src/components/preview-banner.tsx`, `apps/web/src/app/(app)/reports/page.tsx`
- Maybe create: `apps/web/src/components/charts/comparison-bars.tsx`
- Reference: `MOBILE.dc.html` charts — segmented gauges (User Satisfaction / Distribution) lines 502–551, comparison "Reduce Spending" lines 554–567, bar chart 477–499; `WEB.dc.html` category bars 180–187.

**Interfaces:**
- Produces: `<PreviewBanner label?="Preview — sample data" />` — a small pill/banner (cream or powder, `Icon`, muted text) marking a non-live surface.
- Consumes: `BudgetGauge`, `CategoryBars`, `Badge`, `Icon`, `SegmentedTabs`.

- [ ] **Step 1: Build `PreviewBanner`** — a small token-styled marker (e.g. powder-blue pill with an `info`/`sparkles`-style Lucide icon from the icon set + "Preview — sample data" text). Reusable across the three aspirational pages.
- [ ] **Step 2: Build the Reports page** — an analytics preview composing: a header (title "Reports" + `PreviewBanner`), a `SegmentedTabs` (Overview / Analytics / Reports — visual), two segmented gauges reproducing the `MOBILE.dc.html` "User Satisfaction" + "Distribution" cards (use `BudgetGauge` with the mock `[0.45, 0.25, 0.30]` fractions + the mock legends from source lines 521–525 / 544–548), a `CategoryBars` block, and the before/after "Reduce Spending" comparison (source 554–567 — build `comparison-bars.tsx` if it can't be composed). ALL data from local `MOCK_*` constants; the page is non-live.
- [ ] **Step 3: Typecheck + build.** `pnpm --filter web typecheck && pnpm --filter web build` → pass; `/reports` resolves (nav link no longer 404). Stage (no commit).

> The Reports page uses literal sample copy/labels from the source (User Satisfaction, Highly Satisfied, Reduce Spending, etc.) per D-W1, and is clearly marked Preview.

---

## Task 2: Cards page

**Files:**
- Create: `apps/web/src/app/(app)/cards/page.tsx`
- Reference: `MOBILE.dc.html` account selector lines 351–363, saved card rows 365–377 (Mastercard/Visa row anatomy), list-row selected/idle states.

**Interfaces:**
- Consumes: `Icon`, `Badge`, `Button`, `Avatar`, `PreviewBanner` (Task 1).

- [ ] **Step 1: Build the Cards page** reproducing the saved-card + account-selector anatomy (source 351–377): a header (title "Cards" + `PreviewBanner`), an "Add Account or Card" selection-card group (Debit/Credit Card selected dark card + Bank Account idle card, with the radio-dot affordance), and a saved-cards list (Mastercard row: dark card + dual-circle mark + masked number `12** **** ** ****** **65`; Visa row: idle card + "VISA" wordmark). An "Add Another Card" `Button variant="secondary"`. ALL mock; a note clarifies our product does not store card numbers (display-only preview). Token-only (the Mastercard/Visa brand-mark colors are in the token set — `mastercardRed`/`mastercardOrange`/`visaBlue`).
- [ ] **Step 2: Typecheck + build** → pass; `/cards` resolves. Stage (no commit).

---

## Task 3: AI Assistant page

**Files:**
- Create: `apps/web/src/app/(app)/ai/page.tsx` (+ a small client input wrapper if you want a controlled prompt field)
- Reference: `WEB.dc.html` AI card lines 190–195 (black card, lime bot icon, "Ask Sundae AI", lime CTA); compose a chat-shell layout around that language.

**Interfaces:**
- Consumes: `Icon`, `Button`, `Avatar`, `SearchInput`/native input, `PreviewBanner`.

- [ ] **Step 1: Build the AI Assistant chat shell** (non-live): a header (title "AI Assistant" + `PreviewBanner`), a conversation area with a couple of sample exchanges (a user bubble + an assistant bubble styled with the black AI-card language + lime `bot` icon avatar), a row of suggested prompt chips (pill buttons with sample prompts), and a bottom prompt input (`SearchInput`-style field + a lime send `Button`). Literal copy per D-W1 — the assistant persona/copy matches the mockup's "Ask Sundae AI" language. The input is a no-op (or a controlled field that appends a canned "Preview" response); clearly non-live. No model call, no backend.
- [ ] **Step 2: Typecheck + build** → pass; `/ai` resolves. Stage (no commit).

> State in your report whether the prompt field is a pure no-op or a canned-response demo, and that no backend/model is called.

---

## Task 4: Topbar chrome — global search + notifications overlays

**Files:**
- Create: `apps/web/src/components/topbar-search.tsx`, `apps/web/src/components/topbar-notifications.tsx`
- Modify: `apps/web/src/components/topbar.tsx`
- Reference: `WEB.dc.html` topbar search pill line 86 + notification bell line 87 (lime dot).

**Interfaces:**
- Consumes: `SearchInput`, `Icon`, `Badge`, `Button`.

- [ ] **Step 1: Global search overlay** (`topbar-search.tsx`, `'use client'`): clicking the topbar search pill opens a search panel (a dropdown/modal under the pill) with a real `SearchInput` (controlled). On submit (Enter), navigate to the REAL `/expenses?q=<term>` route (reuses the existing expenses merchant filter — this is genuinely functional, not fake). Below the input, show a small "Search your expenses" hint + a few recent-search placeholder chips (mock, clearly illustrative). Close on Escape/blur/outside-click.
- [ ] **Step 2: Notifications panel** (`topbar-notifications.tsx`, `'use client'`): clicking the bell opens a panel listing a few `MOCK_NOTIFICATIONS` (icon + title + timestamp rows, e.g. "Receipt captured", "Budget 90% reached", "Duplicate found") with the lime unread dot on the bell reflecting a static unread count. A "Mark all read" affordance may clear the dot in local state. Clearly non-live/preview.
- [ ] **Step 3: Wire into `topbar.tsx`** — replace the search pill's no-op with the `TopbarSearch` trigger and the bell's no-op with the `TopbarNotifications` trigger. Keep the topbar's existing title/subtitle + Add Expense button. Preserve the pathname-derived title from 2b.
- [ ] **Step 4: Typecheck + build** → pass; search opens + navigates to `/expenses?q=`; bell opens the panel. Stage (no commit).

> Search navigation to `/expenses?q=` is real (reuses the 2b filter). Notifications data is mock/preview only. State both clearly in your report.

---

## Self-Review

**Spec coverage:**
- Reports aspirational screen → Task 1 ✓
- Cards aspirational screen → Task 2 ✓
- AI Assistant aspirational screen → Task 3 ✓
- Global search + notifications chrome → Task 4 ✓
- Clearly non-live (PreviewBanner + MOCK_* constants) → Tasks 1–4 ✓
- Literal copy (D-W1) on reference/placeholder surfaces → Tasks 1–3 ✓
- Never store card numbers (display-only preview) → Task 2 ✓
- Nav links (Reports/Cards/AI) resolve (no 404) → Tasks 1–3 ✓
- Token-only, compose existing components → all tasks ✓

**Placeholder scan:** These pages are intentionally placeholder, but the "placeholder-ness" is explicit (PreviewBanner + MOCK_* naming), NOT vague. Each task names the exact source anatomy to reproduce, the exact components to compose, and the mock constants. No TBD.

**Type consistency:** `PreviewBanner` (Task 1) reused by Tasks 2–3. `TopbarSearch`/`TopbarNotifications` (Task 4) names consistent with the topbar import. Charts/primitives reused by name from 2a/2b.

**Deferred-2b polish that can be folded in opportunistically (not required):** extract a shared `OriginBadge`, add a `Badge` accent variant, delete/tokenize dead `donut.tsx`/`bar-chart.tsx`. If a task naturally touches these, clean them; otherwise leave for a dedicated cleanup.
