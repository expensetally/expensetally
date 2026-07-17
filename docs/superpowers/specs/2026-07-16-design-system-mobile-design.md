# Design System — Sub-project 3: Mobile Design System (`apps/mobile`)

**Date:** 2026-07-16
**Status:** Design — awaiting user review
**Source of truth:** `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`, read line-by-line 2026-07-16), on the shared tokens from sub-project 1 (`@expense-tally/tokens` → `apps/mobile/src/lib/theme.ts`).
**Depends on:** Sub-project 1 (Foundations) — COMPLETE (mobile `theme.ts` + Urbanist/JetBrains Mono fonts already bound). Sub-project 2 (Web) — COMPLETE (reference for parity + the same design decisions).

## Context

Sub-project 1 rebound the mobile token/theme/font layer. This sub-project rebuilds `apps/mobile`'s **UI** to the new design language 1:1: a reusable React Native component library, migration of every existing screen, new aspirational screens, and a mobile design-system reference screen. Components are rebuilt **in place** in `apps/mobile/src/components/` (the chosen architecture — no shared native UI package).

Current state that shapes the work:
- The app uses **unicode-glyph** navigation (⊙ ≡ ◎ ⚙) and has **no icon library** and **no `react-native-svg`**. This sub-project adds both.
- The bottom nav is a 4-tab, non-overlapping row; the design wants 5 overlapping 56px circles with Lucide icons.
- The app is **capture-first** (index = camera) and has **no Home/Dashboard screen**; the design implies one ("Hello Robert" greeting home).
- Existing screens: `index` (capture), `sign-in`, `expenses/index`, `expenses/[id]`, `review/[receiptId]`, `manual`, `budgets`, `connections`, `settings`, `matches`. Components: `bottom-nav`, `category-sheet`, `budget-sheet`.
- Platform constraints (project memory): stay on **Expo SDK 54**; `expo-image` must NOT be in `app.json` `plugins`; `@expo/metro-runtime` must stay a direct dep. **Never run on a device** (no simulator) — verify via typecheck + `expo export --platform web` + Playwright screenshots of the web build.

## Approved decisions (this sub-project; user-confirmed 2026-07-16)

- **D-M1 — Full 1:1 like web.** Adopt the design's 5-circle bottom nav mapped to: **Home/Dashboard** (house), **Expenses** (wallet), **Budgets** (circle-dollar-sign), **Reports** (chart-pie, aspirational), **AI Assistant** (bot, aspirational). Build a NEW mobile **Home/Dashboard** screen (greeting + overview, mirroring web) and NEW **Reports** + **AI Assistant** placeholder screens. **Capture** (camera) becomes a prominent **floating action button** always accessible from the primary screens. **Settings** is reached via a **header avatar** (not a nav slot). Existing `connections`/`matches`/`review`/`manual` remain reachable from their entry points (settings, expenses, capture flow).
- **D-M2 — Literal copy** (inherits D-W1): reproduce the mockup copy verbatim ("Ask Sundae AI", sample labels). Aspirational surfaces carry a "Preview — sample data" marker (mirrors web `PreviewBanner`).
- **D-M3 — Live data where a V1 metric exists** (inherits D-W2/D-W3): the Home/Dashboard greeting + tiles + charts use the user's real data (real signed-in user in the greeting/avatar); genuinely-aspirational widgets/screens (AI card, Reports, AI Assistant) are placeholder, clearly non-live. Never fabricate numbers — omit rather than invent.
- **D-M4 — Icons + SVG tech.** Icons via **`lucide-react-native`** (mirrors web's `lucide-react`, uses the same token icon-name set + stroke); charts and the success-seal modal via **`react-native-svg`**. Both are Expo-SDK-54-compatible and installed via `expo install`. This replaces the current unicode glyphs.
- **D-M5 — Verification.** Per phase: `pnpm --filter mobile typecheck` + `pnpm --filter mobile exec expo export --platform web`, then serve the web build and drive it with Playwright for screenshots at a phone width (~390px), compared against `MOBILE.dc.html`. `react-native-web` is an approximation (not native pixels; camera is native-only and will render a fallback on web) — it catches layout/token/render regressions, not native-only behavior. No device run.

## Goals

- `apps/mobile` reads as the mockup at phone width: every component from `MOBILE.dc.html` exists as a reusable, independently-testable RN component on the new tokens.
- Every existing screen migrated to the new components with all behavior preserved (auth, capture/offline queue, review, categorize/save, budgets, connections, settings, matches, manual entry).
- New aspirational surfaces (Home/Dashboard live; Reports + AI Assistant placeholder) + the 5-circle nav + capture FAB + header-avatar settings.
- A mobile design-system reference screen (the component gallery) for fidelity verification.
- SDK 54 preserved; typecheck + web-export clean; Playwright web screenshots per phase.

## Non-goals

- Native device/simulator testing (impossible here; deferred to the user).
- New backend/data features for aspirational screens (Reports analytics, AI chat) — placeholders only.
- Changing capture/extraction/matching/budget business logic (presentation only).
- Committing (user controls commits; no-commit mode on master).

## Internal decomposition (each phase → its own plan → its own SDD cycle)

### Phase 3a — Icons/SVG deps, primitives, bottom nav, success modal, reference screen
The foundation the screens compose from. Mirrors web Phase 2a.

- **Deps + Icon wrapper:** `expo install lucide-react-native react-native-svg`. Build `components/ui/Icon.tsx` — a wrapper over `lucide-react-native` mapping the token `icons.names` (kebab) to the library's PascalCase exports (reuse the web `RENAMES` insight: `more-vertical`→`EllipsisVertical`), default stroke 1.8, sizes from `icons.sizes`.
- **Primitives** (`components/ui/`), reproducing `MOBILE.dc.html`:
  - `Button` — `primary` (#2B2B2B pill, full-width, h60, 16/600), `secondary` (white), `accent` (lime); optional leading Icon. (lines 224–235)
  - `IconButton` — 48px circle variants: lime, black, white-bordered, bell-with-dot, more-vertical. (237–244)
  - `SegmentedTabs` / `Chip` — time-range + filter + two-up-tab; active #2B2B2B pill, idle white 1px border, on-cream track. (252–272)
  - `Badge` — trend (positive/alert/black), data tooltip (black/white-shadow/positive), + legend dots. (280–300)
  - `Avatar` — lime/powder/black tones, initials, sizes. (302–307)
  - `StatTile` / `Card` — dual stat tile (two numbers + divider + lime arrow circle) + surface cards (lime/powder/dark). (315–343)
  - `ListRow` / `SelectorRow` — account selector (dark selected + radio-dot, cream idle + hollow radio); saved-card row (Mastercard/Visa marks). (351–377)
  - Form fields — `SelectField` (cream + chevron), `AmountField` (white, 1.5px black border, lime caret), `SearchField` (cream pill), `Toggle` (lime on / grey off). (386–414)
  - `Icon` set coverage per `MOBILE.dc.html` icon grid (620–637).
- **`BottomNav`** — rebuild to 5 overlapping 56px circles (overlap −12, active #1A1A1A white icon / idle white 1px, icons 22 stroke ~1.7), Lucide icons house/wallet/circle-dollar-sign/chart-pie/bot. (425–434) Replaces the unicode-glyph nav.
- **`SuccessModal`** — the success sheet: tinted scrim, 40px white close circle, scalloped lime seal + black check + pale-lime halo + sparkle dots (react-native-svg), title (Heading-02/600) + muted body + full-width black Done pill. (576–598) Consumed by the save-confirmation flow in 3b.
- **Charts** (`components/charts/`, react-native-svg): `AreaChart` (lime card, dark-hatch band, dots, focus line + tooltip), `BarChart` (lime card, olive-hatch bars + active black bar + 85% pill/tail/ring knob), `SegmentedGauge` (semicircle wedges + vertical-hatch estimate + pill — port `renderVals` geometry, same as web `computeGaugeVals`), `CategoryBars`, `ComparisonBars` (before/after). (450–567)
- **Reference screen** `app/design-system.tsx` (behind the session gate or a dev route) — a scrollable gallery reproducing the `MOBILE.dc.html` sections (color, type, tokens, buttons, chips, badges, cards, list rows, forms, bottom nav, charts, modal, icons) for fidelity checks.

**Testing 3a:** component logic tests where present (SegmentedTabs control, gauge geometry helper unit test, Toggle state); `pnpm --filter mobile typecheck` + `expo export --platform web`; Playwright screenshot of `design-system` at ~390px.

### Phase 3b — Migrate real screens + Home/Dashboard + nav/FAB/header
Mirrors web Phase 2b. Preserve all behavior.

- **NEW Home/Dashboard** (`app/index` becomes the Home/Dashboard OR a new `app/home` with capture moved to the FAB — resolve routing at plan time): greeting "Hello {firstName}! 👋" (real user), period `SegmentedTabs`, stat tiles (live: total, categories, this-week), `AreaChart` (live spend-over-time), recent transactions list (live), `BudgetGauge` + `CategoryBars` (live), AI card (placeholder). Mirrors the web dashboard with the same live-data discipline (D-M3).
- **Capture FAB + routing:** capture (camera, `expo-camera`) moves behind a floating action button reachable from the primary screens; the existing capture landing / scanner seam / offline queue / review flow is preserved exactly — only its entry point and styling change.
- **Header avatar → Settings:** a header avatar (real user) opens Settings.
- **Restyle existing screens** onto the new components, preserving behavior: `expenses/index` (list + filters), `expenses/[id]` (detail + unmatch), `review/[receiptId]` (confidence highlighting + category sheet), `manual` (numpad entry), `budgets` (stat card + per-budget bars + budget-sheet), `connections` (bank list + Link seam), `settings` (forwarding card, categories, integrations), `matches` (proposals + duplicates), `sign-in`. Reuse `category-sheet` / `budget-sheet` restyled.
- **Success confirmation:** wire `SuccessModal` (3a) into the save-confirmation points (manual save, review save) reproducing the mockup success state.
- **5-circle `BottomNav`** wired to Home/Expenses/Budgets/Reports/AI across the primary screens.

**Testing 3b:** behavior preserved (typecheck + web-export; no logic changes beyond presentation); Playwright web screenshots of the migrated screens (camera renders a native-only fallback on web — expected).

### Phase 3c — Aspirational placeholders
Mirrors web Phase 2c. 1:1 visuals, clearly non-live.

- **Reports** (`app/reports`): segmented gauges (User Satisfaction / Distribution), `CategoryBars`, `ComparisonBars` — mock `MOCK_*` data + "Preview" marker.
- **AI Assistant** (`app/ai`): chat shell (black "Ask Sundae AI" card, sample conversation, prompt chips, no-op input) — literal copy (D-M2), non-live.
- Any remaining chrome (e.g. a notifications affordance) as placeholder if the design calls for it.

**Testing 3c:** navigable via the 5-circle nav; typecheck + web-export clean; Playwright screenshots; placeholders clearly non-live.

## Architecture & boundaries

- **Components in place** in `apps/mobile/src/components/{ui,charts}/`, one responsibility per file, typed props, consuming `theme` + `Icon`. Screens compose primitives; they don't re-implement them.
- **Icons:** `lucide-react-native` via the `Icon` wrapper (the token `icons.names` set). **SVG:** `react-native-svg` for charts + the success seal. Both via `expo install` (SDK-54 pinned).
- **Fonts:** already loaded (foundations) — components use `theme.font.*` family names (`Urbanist_600SemiBold`, etc.).
- **Data:** real screens use the existing `lib/*` data helpers (`budgets`, `review`, `uploads`, `categories`, `bank`, `supabase`) + `@expense-tally/core`; no new data layer. Placeholders use local `MOCK_*` constants.
- **Routing:** `expo-router`. Resolve the capture-vs-home routing at plan time (capture moves to a FAB; Home/Dashboard becomes a primary tab). Keep the session gate in `_layout.tsx` (foundations) intact.
- Per `apps/mobile/AGENTS.md`: verify against the pinned Expo SDK docs before writing Expo API code.

## Data flow

Tokens (`theme.ts`) → primitives/charts → screens. Real screens pull live data via the existing `lib/*` helpers + core; placeholders read local `MOCK_*`. One-way; presentation only.

## Error handling / edge cases

- Charts guard empty/one-point series (no NaN geometry) — same rule as web.
- Home/Dashboard empty state (no expenses → zeroed tiles + empty chart/list copy), truthful (no fabricated numbers).
- Capture on web export renders a native-only fallback (camera unsupported in browser) — expected; the Playwright pass documents it, real camera is native-only.
- Aspirational placeholders never appear live (Preview marker + `MOCK_*`).
- Auth/session gate (foundations) unchanged; new screens sit behind it.

## Testing strategy

- Unit: `SegmentedTabs`/`Toggle` state, the gauge geometry helper (port of `renderVals`, asserted against known angles) — via vitest if wired for mobile, else a small pure-TS test.
- Integration: `pnpm --filter mobile typecheck` + `expo export --platform web` after each phase.
- Visual: serve the web export and Playwright-screenshot each phase at ~390px vs `MOBILE.dc.html` (D-M5).
- No device/simulator run (project constraint).

## Units & boundaries (isolation check)

- `components/ui/*` — one primitive per file; deps = theme + `Icon`.
- `components/charts/*` — one chart per file; deps = theme + `react-native-svg`; pure props → SVG.
- `components/bottom-nav.tsx` — the 5-circle nav; deps = nav config + `Icon`.
- `components/success-modal.tsx` — the success sheet; deps = theme + `react-native-svg`.
- screens under `app/*` — compose primitives/charts + `lib/*` (real) or `MOCK_*` (placeholder).

## Open items

- Capture-vs-Home routing shape (capture → FAB; Home/Dashboard → primary tab) — resolved at Phase 3b plan time against `expo-router` conventions; state the chosen structure in the plan.
- `lucide-react-native` + `react-native-svg` exact SDK-54-compatible versions — pinned via `expo install` at 3a implementation.
- Expo-web serving mechanism for Playwright (dev server vs static `dist` serve) — resolved at 3a (first verification).
- Remote `claude_design` MCP verification still pending user `/design-login` (local export authoritative).
- Real on-device smoke (camera/offline/touch/nav) remains the user's to run later (no simulator here) — carries the standing device-test gap.
