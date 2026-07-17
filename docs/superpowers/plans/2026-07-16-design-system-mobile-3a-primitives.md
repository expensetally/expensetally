# Mobile Design System — Phase 3a (Deps, Primitives, Bottom Nav, Success Modal, Charts, Reference) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build the mobile design-system foundation UI — icon/SVG deps, the reusable RN primitive library, the 5-circle overlapping bottom nav, the success-seal modal, the SVG charts, and a `design-system` reference screen — reproducing `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`) 1:1 on the tokens from sub-project 1.

**Architecture:** Components live in `apps/mobile/src/components/{ui,charts}/`, in-place, using React Native `StyleSheet` + the `theme` (from `apps/mobile/src/lib/theme.ts`) + `@expense-tally/tokens` `colors`. Icons via `lucide-react-native`; charts + the success seal via `react-native-svg`. The gauge geometry is a shared pure helper in `@expense-tally/tokens`.

**Tech Stack:** Expo SDK 54 (pinned — do NOT bump), React Native 0.81.5, React 19.1.0, expo-router, `lucide-react-native`, `react-native-svg`, TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-mobile-design.md`
**Design source (in repo, authoritative pixel reference):** `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`).
**Depends on:** Sub-project 1 (mobile `theme.ts` + fonts). Web sub-project (parity reference — the same components exist in `apps/web/src/components` and can be consulted for structure/logic).

## Global Constraints

- **NO COMMITS.** No-commit mode on `master`. Implementers leave work in the working tree; never `git commit`/branch. `git add` lines are staged-only reminders.
- **Expo SDK 54 pinned.** Per `apps/mobile/AGENTS.md` + project memory: do NOT bump Expo; install native deps with **`expo install`** (not raw `pnpm add`) so versions are SDK-54-compatible. `expo-image` must NOT be added to `app.json` `plugins`. Keep `@expo/metro-runtime` a direct dep. If `expo install` resolves an SDK-incompatible version, STOP and report BLOCKED.
- **Token-derived, no raw hex.** Every color/spacing/radius comes from `theme.*` (extended in Task 1) or `colors`/`radius` from `@expense-tally/tokens`. Do NOT hardcode hex in components. Exact values live in `MOBILE.dc.html`; the token names carry them.
- **1:1 fidelity** to `MOBILE.dc.html`. When a task says "reproduce lines X–Y", open that file and match sizes/radii/spacing/colors/icon names/stroke exactly.
- **Icons:** `lucide-react-native` via the `Icon` wrapper (Task 1). Fonts already loaded — use `theme.font.*` family names for text.
- **NEVER run on a device/simulator.** Verify: `pnpm --filter mobile typecheck` + `pnpm --filter mobile exec expo export --platform web` each task; the reference screen (Task 7) is screenshotted via Playwright on the web build at ~390px.
- **No logic changes to existing screens in this phase** — 3a is components only. Screen migration is 3b.

## File Structure

**Created:**
- `packages/tokens/src/gauge.ts` — `computeGaugeVals` (shared pure geometry) + export from `index.ts`
- `packages/tokens/src/gauge.test.ts`
- `apps/mobile/src/components/ui/icon.tsx` — lucide-react-native wrapper
- `apps/mobile/src/components/ui/button.tsx`, `icon-button.tsx`, `badge.tsx`, `avatar.tsx`
- `apps/mobile/src/components/ui/segmented-tabs.tsx`, `select-field.tsx`, `amount-field.tsx`, `search-field.tsx`, `toggle.tsx`
- `apps/mobile/src/components/ui/stat-tile.tsx`, `surface-card.tsx`, `list-row.tsx`, `selector-row.tsx`
- `apps/mobile/src/components/ui/index.ts` — barrel
- `apps/mobile/src/components/charts/area-chart.tsx`, `bar-chart.tsx`, `segmented-gauge.tsx`, `category-bars.tsx`, `comparison-bars.tsx`
- `apps/mobile/src/components/success-modal.tsx`
- `apps/mobile/src/app/design-system.tsx` — reference gallery screen

**Modified:**
- `apps/mobile/package.json` — add `lucide-react-native`, `react-native-svg` (via `expo install`)
- `apps/mobile/src/lib/theme.ts` — extend with the ramp/chart/overlay/brand tokens (Task 1)
- `apps/mobile/src/components/bottom-nav.tsx` — rebuild to the 5-circle overlapping nav (Task 5)
- `packages/tokens/src/index.ts` — export `computeGaugeVals`
- `apps/mobile/src/app/_layout.tsx` — allow `design-system` past the session gate for verification (Task 7)

---

## Task 1: Deps + theme extension + `Icon` + shared gauge geometry

**Files:**
- Modify: `apps/mobile/package.json` (via `expo install`), `apps/mobile/src/lib/theme.ts`
- Create: `packages/tokens/src/gauge.ts`, `packages/tokens/src/gauge.test.ts`; modify `packages/tokens/src/index.ts`
- Create: `apps/mobile/src/components/ui/icon.tsx`

**Interfaces:**
- Produces: `theme` gains `border, borderCard, borderInput, divider, dividerRow, label, navIdle, bodySecondary, darkCardMuted, onCream3A, powderBlue, chartOlive, barStroke, hatchGrey, hatchGreyLight, sealMid, sealPale, blackA06, blackA08, blackA14, blackA40, limeA15, mastercardRed, mastercardOrange, visaBlue` (all from `colors`).
- Produces: `computeGaugeVals(opts?)` in `@expense-tally/tokens` (identical port of the design's `renderVals`).
- Produces: `<Icon name={IconName} size?={number} color?={string} strokeWidth?={number} />` (default strokeWidth 1.8, size `icons.sizes.control`).

- [ ] **Step 1: Install native deps (SDK-54-safe)**

Run: `pnpm --filter mobile exec expo install lucide-react-native react-native-svg`
Then: `pnpm install`
Expected: both added at SDK-54-compatible versions (`react-native-svg` is on the Expo SDK list; `lucide-react-native` peer-depends on `react-native-svg`). Report the versions. If `expo install` refuses, STOP + report BLOCKED.

- [ ] **Step 2: Add the shared gauge geometry to `packages/tokens`**

Create `packages/tokens/src/gauge.ts` (identical math to the design's `renderVals`, `MOBILE.dc.html:654–675`):

```ts
export interface GaugeVals {
  w1: string; w2: string; w3: string
  lx1: string; ly1: string; lx2: string; ly2: string
  prx: string; pry: string; ptx: string; pty: string
}

export function computeGaugeVals(opts: { gap?: number; cx?: number; cy?: number; r?: number; fractions?: [number, number, number] } = {}): GaugeVals {
  const gap = opts.gap ?? 2
  const cx = opts.cx ?? 130
  const cy = opts.cy ?? 140
  const R = opts.r ?? 118
  const [f1, f2, f3] = opts.fractions ?? [0.45, 0.25, 0.3]
  const pt = (deg: number): [string, string] => {
    const r = (deg * Math.PI) / 180
    return [(cx + R * Math.cos(r)).toFixed(1), (cy - R * Math.sin(r)).toFixed(1)]
  }
  const avail = 180 - 2 * gap
  const s1 = 180, e1 = s1 - f1 * avail
  const s2 = e1 - gap, e2 = s2 - f2 * avail
  const s3 = e2 - gap, e3 = s3 - f3 * avail
  const wedge = (a: number, b: number): string => {
    const [x1, y1] = pt(a); const [x2, y2] = pt(b)
    return `M${cx},${cy} L${x1},${y1} A${R} ${R} 0 0 1 ${x2},${y2} Z`
  }
  const at = (deg: number, r: number): [number, number] => {
    const rad = (deg * Math.PI) / 180
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)]
  }
  const [l1x, l1y] = at((s1 + e1) / 2, 68)
  const [l2x, l2y] = at((s2 + e2) / 2, 66)
  const [pcx, pcy] = at((s3 + e3) / 2, 70)
  return {
    w1: wedge(s1, e1), w2: wedge(s2, e2), w3: wedge(s3, e3),
    lx1: l1x.toFixed(1), ly1: (l1y + 6).toFixed(1),
    lx2: l2x.toFixed(1), ly2: (l2y + 6).toFixed(1),
    prx: (pcx - 23).toFixed(1), pry: (pcy - 13).toFixed(1),
    ptx: pcx.toFixed(1), pty: (pcy + 5).toFixed(1),
  }
}
```

Add to `packages/tokens/src/index.ts`: `export { computeGaugeVals, type GaugeVals } from './gauge'`.

- [ ] **Step 3: Write the gauge test**

Create `packages/tokens/src/gauge.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { computeGaugeVals } from './gauge'

describe('computeGaugeVals', () => {
  it('returns three wedge paths from the center with arc radius 118', () => {
    const v = computeGaugeVals()
    expect(v.w1.startsWith('M130,140')).toBe(true)
    expect(v.w2).toContain('A118 118')
  })
  it('never produces NaN with a custom gap', () => {
    const v = computeGaugeVals({ gap: 4 })
    expect(v.w1.includes('NaN')).toBe(false)
    expect(v.w3.includes('NaN')).toBe(false)
  })
})
```

Run: `pnpm --filter @expense-tally/tokens test`
Expected: PASS (existing pins + these 2).

- [ ] **Step 4: Extend `theme.ts`**

In `apps/mobile/src/lib/theme.ts`, add these keys to the `theme` object (import `colors` already present), sourced from `colors`:

```ts
  // Ramp / borders
  border: colors.border,
  borderCard: colors.borderCard,
  borderInput: colors.borderInput,
  divider: colors.divider,
  dividerRow: colors.dividerRow,
  label: colors.label,
  navIdle: colors.navIdle,
  bodySecondary: colors.bodySecondary,
  darkCardMuted: colors.darkCardMuted,
  onCream3A: colors.onCream3A,
  powderBlue: colors.powderBlue,
  // Chart palette
  chartOlive: colors.chartOlive,
  barStroke: colors.barStroke,
  hatchGrey: colors.hatchGrey,
  hatchGreyLight: colors.hatchGreyLight,
  sealMid: colors.sealMid,
  sealPale: colors.sealPale,
  // Overlays
  blackA06: colors.blackA06,
  blackA08: colors.blackA08,
  blackA14: colors.blackA14,
  blackA40: colors.blackA40,
  limeA15: colors.limeA15,
  // Brand marks
  mastercardRed: colors.mastercardRed,
  mastercardOrange: colors.mastercardOrange,
  visaBlue: colors.visaBlue,
```

- [ ] **Step 5: Create the `Icon` wrapper**

Create `apps/mobile/src/components/ui/icon.tsx`:

```tsx
import { icons as lucideIcons } from 'lucide-react-native'
import { icons as iconTokens } from '@expense-tally/tokens'
import { theme } from '../../lib/theme'

function toPascal(name: string): string {
  return name.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
}

// lucide renamed some icons after the design was authored.
const RENAMES: Record<string, string> = { 'more-vertical': 'EllipsisVertical' }

export type IconName = (typeof iconTokens.names)[number]

interface IconProps {
  name: IconName
  size?: number
  color?: string
  strokeWidth?: number
}

export function Icon({ name, size = iconTokens.sizes.control, color = theme.ink, strokeWidth = iconTokens.defaultStroke }: IconProps) {
  const exportName = RENAMES[name] ?? toPascal(name)
  const Cmp = (lucideIcons as Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>>)[exportName]
  if (!Cmp) return null
  return <Cmp size={size} color={color} strokeWidth={strokeWidth} />
}
```

- [ ] **Step 6: Verify**

Run: `pnpm --filter @expense-tally/tokens test` (PASS) and `pnpm --filter mobile typecheck` (clean) and `pnpm --filter mobile exec expo export --platform web` (completes; `react-native-svg` + `lucide-react-native` resolve on web).

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add packages/tokens apps/mobile/package.json apps/mobile/src/lib/theme.ts apps/mobile/src/components/ui/icon.tsx pnpm-lock.yaml
```

---

## Task 2: Core primitives — Button, IconButton, Badge, Avatar

**Files:**
- Create: `apps/mobile/src/components/ui/{button,icon-button,badge,avatar}.tsx`, and start `apps/mobile/src/components/ui/index.ts`
- Reference: `MOBILE.dc.html` buttons 224–235, icon buttons 237–244, badges/tooltips/legend 280–300, avatars 302–307.

**Interfaces:**
- Consumes: `Icon`, `theme`.
- Produces (RN components, `StyleSheet` + `theme`):
  - `<Button variant="primary"|"secondary"|"accent" icon?={IconName} onPress fullWidth? disabled?>label</Button>` — pill; primary `theme.pill` (#2B2B2B) white h60 16/600; secondary white; accent `theme.accent` ink. Full-width default true.
  - `<IconButton variant="lime"|"black"|"white"|"bell"|"more" icon={IconName} onPress />` — 48px circle; `bell` shows the lime notification dot.
  - `<Badge variant="positive"|"alert"|"black"|"tooltip"|"tooltipPositive" >text</Badge>` — pill; positive `theme.positive` white, alert `theme.error` white, black `theme.ink` white, tooltip white + elevation-L2 ink, tooltipPositive `theme.positive`.
  - `<LegendDot variant="lime"|"powder"|"hatch" >label</LegendDot>` — legend swatch + label (297–299).
  - `<Avatar tone="lime"|"powder"|"black" size?={number}>initials</Avatar>` — circle; lime/powder ink text, black white text.

- [ ] **Step 1: Implement Button, IconButton, Badge, LegendDot, Avatar** reproducing the referenced source anatomy using `theme` tokens (no hex). Each is one file, typed props, `StyleSheet`. Use `Pressable` for pressables with `accessibilityRole="button"` + labels. Follow the existing mobile `StyleSheet` conventions (see `components/bottom-nav.tsx`).
- [ ] **Step 2: Barrel** — create/append `apps/mobile/src/components/ui/index.ts` exporting `Icon`, `IconName`, `Button`, `IconButton`, `Badge`, `LegendDot`, `Avatar`.
- [ ] **Step 3: Verify** — `pnpm --filter mobile typecheck` + `expo export --platform web` pass. Stage (no commit).

---

## Task 3: Interactive/form primitives — SegmentedTabs, SelectField, AmountField, SearchField, Toggle

**Files:**
- Create: `apps/mobile/src/components/ui/{segmented-tabs,select-field,amount-field,search-field,toggle}.tsx`; append barrel.
- Reference: `MOBILE.dc.html` segmented 252–272, forms 386–414.

**Interfaces:**
- Consumes: `Icon`, `theme`.
- Produces:
  - `<SegmentedTabs options={{value,label}[]} value onChange variant?={'cream'|'plainRow'} />` — controlled; active `theme.pill` pill white, idle white 1px `theme.border` (plainRow) or ink-on-cream (cream). (252–270)
  - `<SelectField value placeholder onPress />` — cream, chevron-down. (387–391)
  - `<AmountField value focused? />` — white, focus 1.5px `theme.ink` border, lime caret block. (395–399)
  - `<SearchField value onChangeText placeholder? />` — cream pill, search icon. (403–407)
  - `<Toggle value onValueChange />` — 52×30 track, lime on (`theme.accent`, knob right, black knob) / grey off (knob left, white knob). (410–413)

- [ ] **Step 1 (TDD-ish, pure state):** `SegmentedTabs` and `Toggle` carry controlled logic. Since mobile has no RN component test runner, verify their logic by construction + the Playwright reference pass (Task 7). Implement them as pure controlled components (no internal state shadowing `value`).
- [ ] **Step 2: Implement all five** reproducing the source anatomy with `theme` tokens. `Toggle` uses `Pressable` + `accessibilityRole="switch"` + `accessibilityState={{ checked: value }}`. `SearchField` uses a real `TextInput`.
- [ ] **Step 3: Barrel + verify** — append exports; `pnpm --filter mobile typecheck` + `expo export --platform web` pass. Stage (no commit).

---

## Task 4: Cards + list rows — StatTile, SurfaceCard, ListRow, SelectorRow

**Files:**
- Create: `apps/mobile/src/components/ui/{stat-tile,surface-card,list-row,selector-row}.tsx`; append barrel.
- Reference: `MOBILE.dc.html` dual stat tile 315–327, surface cards 329–343, account selector 351–363, saved card rows 365–377.

**Interfaces:**
- Consumes: `Icon`, `Avatar`, `theme`.
- Produces:
  - `<StatTile left={{value,label}} right={{value,label}} onPressArrow? />` — white L2 card, two numbers + divider + lime 52px arrow circle. (316–327)
  - `<SurfaceCard tone="lime"|"powder"|"dark" icon={IconName} title subtitle />` — 24-radius surface card, icon circle + labels; dark = ink card white text. (330–342)
  - `<ListRow selected? leading={ReactNode} title subtitle trailing?={ReactNode} onPress />` — 22-radius row; selected = dark card + radio-dot affordance; idle = cream + hollow radio. (352–362) Used for account/connection rows.
  - `<SavedCardRow brand="mastercard"|"visa" masked selected? onPress />` — the Mastercard (dual red/orange mark) / Visa (wordmark) row, masked number, radio. (367–376) Brand marks via `theme.mastercardRed/mastercardOrange/visaBlue`.

- [ ] **Step 1: Implement all four** reproducing the source anatomy with `theme` tokens. Radio affordance: selected = 6px lime ring on ink; idle = 1.5px `theme.radioIdle`. (colors.radioIdle — add to theme if not present, or use `colors.radioIdle` via tokens import; note which.)
- [ ] **Step 2: Barrel + verify** — append exports; typecheck + export pass. Stage (no commit).

---

## Task 5: BottomNav (5-circle overlap) + SuccessModal (SVG seal)

**Files:**
- Modify: `apps/mobile/src/components/bottom-nav.tsx` (rebuild)
- Create: `apps/mobile/src/components/success-modal.tsx`; create `apps/mobile/src/components/nav-config.ts`
- Reference: bottom nav 425–434; success modal 576–598 (seal SVG 580–593).

**Interfaces:**
- Consumes: `Icon`, `theme`, `react-native-svg`.
- Produces:
  - `NAV_ITEMS` in `nav-config.ts`: `{ key, label, icon, route }[]` = Home(`house`,`/`|`/home`), Expenses(`wallet`,`/expenses`), Budgets(`circle-dollar-sign`,`/budgets`), Reports(`chart-pie`,`/reports`), AI Assistant(`bot`,`/ai`). (Route for Home resolved with 3b routing.)
  - `<BottomNav active={NavKey} />` — 5 overlapping 56px circles (overlap −12 via negative margin + z-index), active = `theme.ink` circle white icon, idle = white circle 1px border ink icon; icons 22 stroke ~1.7. Uses `router.replace(route)`.
  - `<SuccessModal visible title body onDone />` — the success sheet: tinted scrim, 40px white close circle, the scalloped lime seal (react-native-svg `Path` + halo + sparkle dots, `theme.accent`/`sealMid`/`sealPale`, black check), title (Heading-02 600), muted body, full-width black Done `Button`. Use RN `Modal` (transparent) + `react-native-svg` for the seal.

- [ ] **Step 1: Rebuild `bottom-nav.tsx`** to the 5-circle overlap (replace the unicode glyphs with `Icon`). Preserve `accessibilityRole/Label/State`. Export a `NavKey` type. Keep it a drop-in for screens (the `active` prop).
- [ ] **Step 2: Implement `SuccessModal`** with the SVG seal (port the seal paths from `MOBILE.dc.html:580–593`; the scalloped seal `Path`, the pale-lime halo behind, sparkle circles, black check `Path`). Token colors only.
- [ ] **Step 3: Verify** — typecheck + `expo export --platform web` pass. Stage (no commit).

> Note: the existing screens still import the OLD `BottomNav` (4-tab `BottomNavTab`). Changing the exported type may break their typecheck. To keep 3a self-contained, KEEP the old `BottomNavTab` union working (or export both) so existing screens still compile; 3b rewires screens to the new nav. State how you preserved compile-compatibility in your report.

---

## Task 6: Charts — AreaChart, BarChart, SegmentedGauge, CategoryBars, ComparisonBars

**Files:**
- Create: `apps/mobile/src/components/charts/{area-chart,bar-chart,segmented-gauge,category-bars,comparison-bars}.tsx`
- Reference: area 450–474, bar 476–499, segmented gauge 502–551, comparison 554–567.

**Interfaces:**
- Consumes: `theme`, `computeGaugeVals` (from `@expense-tally/tokens`), `react-native-svg` (`Svg, Path, Line, Circle, Rect, Text, Pattern, Defs`).
- Produces (all prop-driven, no baked sample data; NaN-guarded):
  - `<AreaChart value title series={{upper:number[],lower:number[]}} focusIndex? focusLabel weekdays? />` — lime card, dark-hatch band between two smoothed lines, dots, focus line + white tooltip pill, weekday axis. (SVG hatch via `Pattern`.)
  - `<BarChart title bars={{pct:number, badge?:string, badgeTone?, active?, label?}[]} />` — lime card; olive-hatch bars radius 18; active bar solid ink with vertical label + 85%-style pill + tail + hollow ring knob. (486–496)
  - `<SegmentedGauge accent?={string} fractions?={[n,n,n]} labels legend={{label,swatch}[]} title? icon? />` — semicircle wedges (via `computeGaugeVals`), vertical-hatch estimate wedge, positive pill, legend. (505–526)
  - `<CategoryBars items={{label,pct}[]} variant?={'powder'|'plain'} />` — labeled progress bars.
  - `<ComparisonBars beforePct afterPct statValue statCaption />` — before/after split bars (hatch top + lime bottom). (560–566)

- [ ] **Step 1: Implement the five charts** with `react-native-svg`, reproducing the source SVG anatomy, token colors only, `computeGaugeVals` for the gauge. Scope `Pattern` ids per chart instance. Guard empty/one-point series against NaN.
- [ ] **Step 2: Verify** — typecheck + `expo export --platform web` pass (SVG resolves on web). Stage (no commit).

> `react-native-svg` element API differs from web SVG (`<Path d=...>` etc. are components imported from `react-native-svg`, `Text` is `<Text>` from the lib, patterns via `<Defs><Pattern>`). Follow the `react-native-svg` docs; do not use raw DOM `<svg>`.

---

## Task 7: `design-system` reference screen + Playwright web verification

**Files:**
- Create: `apps/mobile/src/app/design-system.tsx`
- Modify: `apps/mobile/src/app/_layout.tsx` (allow `design-system` past the session gate for verification)
- Reference: the whole `MOBILE.dc.html`.

**Interfaces:** consumes every `ui/*` + `charts/*` component + `BottomNav` + `SuccessModal`.

- [ ] **Step 1: Allow the reference screen past the auth gate** — in `_layout.tsx`, add `design-system` to the segments allowed without a session (like `sign-in`), so Playwright can screenshot it without logging in. Keep the rest of the gate intact. (Dev/reference-only; note it.)
- [ ] **Step 2: Build the gallery screen** — a `ScrollView` reproducing the `MOBILE.dc.html` sections: color swatches, type, tokens, buttons, icon buttons, chips/segmented, badges/avatars/legend, cards/stat tiles, list rows/selector/saved-card, forms (select/amount/search/toggle), the 5-circle bottom nav, charts (area/bar/segmented-gauge/comparison/category), and a `SuccessModal` trigger. Feed charts/rows the mockup's sample values so they render identically. Literal sample copy (reference surface).
- [ ] **Step 3: Verify (build + Playwright)** —
  - `pnpm --filter mobile typecheck` (clean) + `pnpm --filter mobile exec expo export --platform web` (completes).
  - Serve the web build and screenshot with Playwright at phone width. Concretely: start the Expo web dev server (`pnpm --filter mobile exec expo start --web` in the background, note the port, e.g. 8081) OR serve the exported `dist` with a static server; then Playwright `browser_resize(390, 844)` → `browser_navigate(http://localhost:<port>/design-system)` → `browser_take_screenshot`. Compare against `MOBILE.dc.html`. Record deltas in the report.
  - State the serving mechanism + port used.
- [ ] **Step 4: Stage (do NOT commit).**

---

## Self-Review

**Spec coverage:**
- Icon/SVG deps + Icon wrapper + shared gauge geometry → Task 1 ✓
- Primitives (Button/IconButton/Badge/LegendDot/Avatar) → Task 2 ✓
- Interactive/form (SegmentedTabs/SelectField/AmountField/SearchField/Toggle) → Task 3 ✓
- Cards + list rows (StatTile/SurfaceCard/ListRow/SavedCardRow) → Task 4 ✓
- 5-circle BottomNav + SuccessModal (SVG seal) → Task 5 ✓
- Charts (Area/Bar/SegmentedGauge/CategoryBars/ComparisonBars) → Task 6 ✓
- `design-system` reference screen + Playwright web verification → Task 7 ✓
- Token-derived (theme extension) → Task 1 ✓; SDK 54 + expo install → Task 1 ✓
- No screen logic changes (3a components only) → all tasks; Task 5 note preserves nav compile-compat ✓

**Placeholder scan:** Visual RN components reference exact `MOBILE.dc.html` source lines + a complete typed API + token mapping (the source is the authoritative target, in-repo). Logic/shared code (Icon, `computeGaugeVals`) is complete. No TBD.

**Type consistency:** `IconName` (Task 1) used by all icon-bearing props. `computeGaugeVals`/`GaugeVals` names match across tokens + test + `SegmentedGauge`. Barrel grows across Tasks 2–4 without renames. `BottomNav`/`NavKey` compile-compat preserved (Task 5 note).

**Two items surfaced for the implementer (defaults given, confirm in report):** Home route shape (`/` vs `/home`) is a 3b concern — Task 5 `nav-config` may use a placeholder route that 3b finalizes; the auth-gate allowance for `design-system` (Task 7) — confirm it doesn't weaken the real gate.
