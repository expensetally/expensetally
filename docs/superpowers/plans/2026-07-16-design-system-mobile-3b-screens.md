# Mobile Design System — Phase 3b (Migrate Real Screens) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Migrate the real mobile screens onto the Phase-3a component library — relocate capture to a floating action button, introduce a new Home/Dashboard (live data) and header-avatar Settings entry, restyle every existing screen, and wire the new `SuccessModal` into the save flows — reproducing `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`) 1:1 while preserving every behavior.

**Architecture:** Screens are Expo-router React Native screens using the existing `lib/*` data helpers + `@expense-tally/core`, composing the Phase-3a primitives (`components/ui/*`), charts (`components/charts/*`), the 5-circle `BottomNav`, and `SuccessModal`. `index.tsx` becomes Home/Dashboard; capture moves to `app/capture.tsx` launched by a `CaptureFab`; Settings is reached via a `HeaderBar` avatar.

**Tech Stack:** Expo SDK 54 (pinned — do NOT bump; `expo install` for any dep), React Native 0.81.5, expo-router, react-native-svg, `@expense-tally/tokens`/`core`.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-mobile-design.md`
**Design source (in repo):** `MOBILE.dc.html`.
**Depends on:** Phase 3a (COMPLETE) — full component library + nav + modal + charts + reference screen.

## Global Constraints

- **NO COMMITS.** No-commit mode on `master`. Implementers leave work in the working tree; never `git commit`/branch.
- **Preserve behavior.** This is a re-skin + IA restructure, NOT a logic change. Camera capture, offline queue drain, permission state machine, receipt extraction polling, confidence highlighting, category/merchant-rule logic, save→insert→detect-duplicates, budget CRUD, bank link/disconnect/match/unmatch, settings copy/sign-out, auth — all must keep working exactly. Do not change `lib/*` semantics (you may add helpers).
- **Expo SDK 54 pinned.** Per `apps/mobile/AGENTS.md` verify against the pinned docs before Expo API code; `expo-image` stays out of `app.json` plugins; keep `@expo/metro-runtime` a direct dep.
- **Token-only — no raw hex** (theme.* / colors.*; overlay tokens available). RN font weights via `fontFamily: theme.font.*`, never `fontWeight`. Reproduce `MOBILE.dc.html` anatomy.
- **D-M3 — live data where a V1 metric exists; never fabricate numbers** (omit rather than invent). Aspirational widgets (Home AI card) are placeholder. **D-M2 literal copy** ("Ask Sundae AI").
- **Verification:** `pnpm --filter mobile typecheck` + `pnpm --filter mobile exec expo export --platform web` each task. Visual: at milestones (after Task 2 Home, and a final phase pass), serve `apps/mobile/dist` (`npx serve -s apps/mobile/dist -l 4567`) and Playwright-screenshot at 390px signed in as the demo fixture (`demo@expensetally.dev` / `ExpenseTally-Dev1!`). Camera renders a native-only fallback on web (expected). No device run.

---

## File Structure

**Created:**
- `apps/mobile/src/app/capture.tsx` — relocated capture screen (from index.tsx)
- `apps/mobile/src/components/capture-fab.tsx` — floating camera button → /capture
- `apps/mobile/src/components/header-bar.tsx` — header with real-user Avatar → /settings

**Modified:**
- `apps/mobile/src/app/index.tsx` — becomes Home/Dashboard (shell in Task 1, live data in Task 2)
- `apps/mobile/src/app/{manual,budgets,connections,settings,matches,sign-in}.tsx`
- `apps/mobile/src/app/expenses/{index,[id]}.tsx`, `apps/mobile/src/app/review/[receiptId].tsx`
- `apps/mobile/src/components/{category-sheet,budget-sheet,bottom-nav}.tsx`
- possibly `apps/mobile/src/lib/queries`-style additions for Home aggregation (or reuse budgets/expenses helpers + core)

---

## Task 1: IA scaffolding — relocate capture, FAB, HeaderBar, Home shell, nav rewire

**Files:**
- Create: `apps/mobile/src/app/capture.tsx`, `apps/mobile/src/components/capture-fab.tsx`, `apps/mobile/src/components/header-bar.tsx`
- Modify: `apps/mobile/src/app/index.tsx` (→ Home shell), `apps/mobile/src/app/expenses/index.tsx` + `budgets.tsx` (nav key), `apps/mobile/src/app/settings.tsx` (drop BottomNav)

**Interfaces:**
- `<CaptureFab />` — a floating lime/charcoal camera IconButton (bottom-right, above the BottomNav) → `router.push('/capture')`.
- `<HeaderBar title? greeting? user={{name,initial}} onAvatarPress />` — top bar with the real-user `Avatar` (→ `/settings`) + optional title/greeting. Uses the session user.

- [ ] **Step 1: Relocate capture to `/capture`.** Move the ENTIRE capture implementation from `apps/mobile/src/app/index.tsx` into a new `apps/mobile/src/app/capture.tsx` — all state (`permissionState`, `flash`, `captures`, `cameraReady`, `uploadStatus`), handlers (`handleRequestPermission`, `handleShutter`, `handleLibrary`, `toggleFlash`, `onCaptured`), both `useEffect`s (permission check + `drainQueue()` on mount), sub-components (`PrimingCard`, `DeniedCard`), imports (`expo-camera`, `lib/scanner`, `lib/uploads`). PRESERVE the behavior exactly. Restyle the controls to the new components (`IconButton`, `Button`, tokens). REMOVE the `BottomNav` (capture is now a focused screen); add a back/close affordance (`router.back()`) since it's FAB-launched. Keep the `router.push('/manual')` entry points.
- [ ] **Step 2: `CaptureFab`.** Create a floating camera button (position absolute, bottom-right, above the 56px nav) → `router.push('/capture')`. Token-styled (lime or charcoal circle + camera Icon). a11y labeled.
- [ ] **Step 3: `HeaderBar`.** Create a header bar with the real signed-in user's `Avatar` (initial from session, → `/settings` on press) + an optional greeting/title. Derive the user like the web shell (name from `user_metadata?.full_name` or email local-part; initial = first upper).
- [ ] **Step 4: `index.tsx` → Home/Dashboard shell.** Replace the capture content with a Home/Dashboard scaffold: `SafeAreaView`/`ScrollView` with the page/cream bg, `<HeaderBar greeting="Hello {firstName}! 👋" .../>`, placeholder content sections (a comment marks where Task 2 fills stat tiles/charts/etc.), `<CaptureFab />`, and `<BottomNav active="home" />`. The app must run (index renders, nav works, FAB opens capture).
- [ ] **Step 5: Nav rewire.** `expenses/index.tsx` → `<BottomNav active="expenses" />` (unchanged key, still valid). `budgets.tsx` → `active="budgets"`. `settings.tsx` → REMOVE `BottomNav` (Settings is now reached via the HeaderBar avatar, not a nav slot); ensure it has a back affordance.
- [ ] **Step 6: Verify.** `pnpm --filter mobile typecheck` + `expo export --platform web` pass. The capture flow still works from the FAB; Home renders; nav navigates. Stage (no commit).

> State in your report exactly what moved to `capture.tsx` and confirm the offline-queue drain + permission SM are intact.

---

## Task 2: Home/Dashboard live data

**Files:**
- Modify: `apps/mobile/src/app/index.tsx` (fill the shell)
- Maybe add: a small Home aggregation helper (reuse `lib/budgets` `fetchCurrentMonthExpenses`, `lib/categories`, and `@expense-tally/core` `spendByCategory`/`spendOverTime`/`periodTotals`/`formatMinor` — mirror the web dashboard).
- Reference: `MOBILE.dc.html` area/stat/gauge/category anatomy; the web dashboard (`apps/web/src/app/(app)/dashboard/page.tsx`) for the live-data pattern (D-M3).

**Interfaces:** consumes `StatTile`/`SurfaceCard`, `AreaChart`, `SegmentedGauge`, `CategoryBars`, `SegmentedTabs`, `Badge`, `Icon`, `Button` + the data helpers.

- [ ] **Step 1: Wire live data.** Fill the Home/Dashboard: greeting (real user, Task 1), period `SegmentedTabs` (Week/Month/Year → date ranges), stat tiles (Total spend / count / this-week — live via core aggregation over the user's expenses; omit trend badges you can't compute — no fabrication), `AreaChart` (live spend-over-time series), a recent-transactions list (latest ~4 expenses, live), `SegmentedGauge` or a budget summary (live from `lib/budgets` — home-currency-consistent like web), `CategoryBars` (live top categories), and an AI card (PLACEHOLDER — literal "Ask Sundae AI" + a "Start a chat" button → `/ai`). Truthful empty state (no expenses → zeroed/empty copy). Keep `<CaptureFab />` + `<BottomNav active="home" />`.
- [ ] **Step 2: Verify (typecheck + export + Playwright).** `pnpm --filter mobile typecheck` + `expo export --platform web`. Then serve `apps/mobile/dist` and Playwright-screenshot `/` at 390px signed in as the demo fixture; confirm the dashboard renders with real (empty-for-demo) data + charts. Record deltas. Stage (no commit).

> Multi-currency-safe (home-currency aggregation). Report which widgets are live vs placeholder.

---

## Task 3: Capture-flow screens — Manual + Review + SuccessModal

**Files:**
- Modify: `apps/mobile/src/app/manual.tsx`, `apps/mobile/src/app/review/[receiptId].tsx`
- Reference: `MOBILE.dc.html` forms (386–414), amount/numpad, success modal (576–598).

- [ ] **Step 1: Manual restyle + SuccessModal.** Restyle `manual.tsx` to the new components (the numpad keys, `AmountField`, `SelectField`/`CategorySheet`, `DatePicker` chips, `Button`) — PRESERVE the amount-first numpad logic, date picker, category selection, `handleSave` (`parseAmountToMinor` → `expenseInsertSchema.parse` → insert → fire-and-forget `detect-duplicates`). Replace the local `SuccessSheet` with the new `<SuccessModal visible={showSuccess} title="Expense Added!" body="Your expense has been saved." onDone={() => router.replace('/')} />` (literal copy per the design). Keep the error banner.
- [ ] **Step 2: Review restyle + SuccessModal.** Restyle `review/[receiptId].tsx` to new components — PRESERVE the 2s extraction polling + 30s timeout, confidence highlighting (low-confidence lime tint + dot), `suggestCategory` + "Remember category" toggle, extras section, `handleSave` (`buildExpenseFromReview` → insert → detect-duplicates → optional `merchant_rules` upsert). Replace the local `SuccessSheet` with the new `SuccessModal` (`onDone` → `router.replace('/')`). Keep the receipt image + `CategorySheet`.
- [ ] **Step 3: Verify.** typecheck + export pass; save flows preserved. Stage (no commit).

---

## Task 4: Expenses list + detail

**Files:**
- Modify: `apps/mobile/src/app/expenses/index.tsx`, `apps/mobile/src/app/expenses/[id].tsx`
- Reference: `MOBILE.dc.html` list rows, badges, stat tile.

- [ ] **Step 1: Expenses list restyle.** Restyle `expenses/index.tsx` to new components — PRESERVE: month-total header (`addMinor`, home currency), date-section grouping, merchant search, the `receipts` query for pending/processing/failed ghost rows, failed-row → `router.push('/review/${receiptId}')`, processing ghost `ActivityIndicator`, pull-to-refresh, empty-state CTA (now → open the CaptureFab route `/capture` instead of `/`), `<BottomNav active="expenses" />`. Use `ListRow`/`Badge`/`StatTile` styling.
- [ ] **Step 2: Expense detail restyle.** Restyle `expenses/[id].tsx` — PRESERVE: expense+receipt+signed-URL+matched-transaction load, `handleCategorySelect` inline update, `handleLooksRight` (keep the inline "Marked as reviewed" banner — NOT a modal), `handleUnmatch` (Alert → `unmatch` → reload), `CategorySheet`, receipt image. New card/row/field styling.
- [ ] **Step 3: Verify.** typecheck + export pass; behavior preserved. Stage (no commit).

---

## Task 5: Budgets + Connections + Matches (+ sheets)

**Files:**
- Modify: `apps/mobile/src/app/budgets.tsx`, `connections.tsx`, `matches.tsx`, `components/category-sheet.tsx`, `components/budget-sheet.tsx`
- Reference: `MOBILE.dc.html` gauge/category bars, list rows/selector, saved-card rows, forms.

- [ ] **Step 1: Budgets restyle.** Restyle `budgets.tsx` — PRESERVE pull-to-refresh, stat card (total budgeted), per-budget `budgetProgress` bars + threshold coloring, empty state, `BudgetSheet` create/edit, `<BottomNav active="budgets" />`. Use `StatTile`/`CategoryBars`/`SegmentedGauge`-style + `Badge`.
- [ ] **Step 2: BudgetSheet + CategorySheet restyle + SuccessModal.** Restyle both sheets to new components (fields, chips, buttons). Replace the `budget-sheet.tsx` local `SuccessSheet` with the new `SuccessModal` (`onDone` → `onSaved()` + `onClose()`). PRESERVE budget CRUD (`createBudget`/`updateBudget`/`deleteBudget`, PLAN_LIMIT/unique handling) and category create/select.
- [ ] **Step 3: Connections + Matches restyle.** `connections.tsx` — PRESERVE `startLink`→WebBrowser→reload, disconnect (Alert→optimistic `pending_removal`); use `ListRow`/`SavedCardRow`/`Badge`. `matches.tsx` — PRESERVE proposal accept/reject + duplicate dismiss/remove (Alert on remove), optimistic removal; new card/row styling.
- [ ] **Step 4: Verify.** typecheck + export pass; all CRUD/actions preserved. Stage (no commit).

---

## Task 6: Settings + Sign-in + retire nav shim + final verify

**Files:**
- Modify: `apps/mobile/src/app/settings.tsx`, `sign-in.tsx`, `components/bottom-nav.tsx`
- Reference: `MOBILE.dc.html` list rows, forms, cover/brand.

- [ ] **Step 1: Settings restyle.** Restyle `settings.tsx` — PRESERVE profile load, forwarding-address copy (2s feedback), → `/connections` + `/matches` nav rows, sign-out. It's a back-nav screen (reached via HeaderBar avatar) — a back affordance, NO BottomNav. New `SurfaceCard`/`ListRow`/`Avatar` styling; show the real user in a profile header.
- [ ] **Step 2: Sign-in restyle.** Restyle `sign-in.tsx` — PRESERVE `run('in')`/`run('up')` Supabase auth + the confirmation message + error alert. New cream/white card + lime wallet wordmark + fields + `Button` primary/secondary (mirror the web sign-in).
- [ ] **Step 3: Retire the compile-compat shim.** Now that no screen passes the old `BottomNavTab` values (Task 1 rewired them; settings dropped nav), simplify `bottom-nav.tsx`: remove `BottomNavTab`, `LEGACY_MAP`, and `resolveActiveKey`; make `active: NavKey`. Confirm no screen still imports/uses the old union (grep). (If any legacy usage remains, fix it here.)
- [ ] **Step 4: Verify (typecheck + export + Playwright milestone pass).** `pnpm --filter mobile typecheck` + `expo export --platform web`. Then serve `apps/mobile/dist` and Playwright-screenshot the key screens at 390px signed in as the demo fixture: `/` (Home), `/expenses`, `/budgets`, `/settings`, `/sign-in` (sign out first), and `/capture`. Record deltas + zero-console-error check. Stage (no commit).

---

## Self-Review

**Spec coverage:**
- Capture → `/capture` via `CaptureFab`; Settings via `HeaderBar` avatar → Task 1 ✓
- NEW Home/Dashboard live data (D-M3) → Task 2 ✓
- SuccessModal wired into manual/review/budget-sheet → Tasks 3 & 5 ✓
- All existing screens restyled preserving behavior → Tasks 3–6 ✓
- 5-circle nav rewired + shim retired → Tasks 1 & 6 ✓
- Literal AI card copy (D-M2) → Task 2 ✓
- Verification typecheck+export+Playwright → each task + milestones ✓

**Placeholder scan:** Screen restyles reference the current file (in repo) + the exact `MOBILE.dc.html` source + explicit preserve-behavior checklists — implementers read both. New components (CaptureFab/HeaderBar) + the Home data-wiring (mirrors the web dashboard pattern, D-M3) are specified. No TBD.

**Type consistency:** `CaptureFab`/`HeaderBar` names consistent across Task 1 (def) and Tasks 2–6 (use). `NavKey` (3a) reused; shim retired in Task 6 only after all rewires. `SuccessModal` props (`visible/title/body/onDone/onClose?`) consistent with the 3a component.

**Deferred-3a polish folded in:** retire `BottomNavTab` shim (Task 6), LegendDot svg hatch / BarChart badge offset remain optional polish (not required for 3b).

**Two items surfaced for implementer decisions (defaults given, confirm in report):** whether `/capture` shows any nav (default: no — focused screen with back); whether Home's budget widget is a `SegmentedGauge` or a simpler summary if the gauge needs data it lacks (default: use real budget spent/remaining, home-currency-only).
