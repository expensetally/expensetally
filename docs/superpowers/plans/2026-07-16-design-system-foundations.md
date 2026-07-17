# Design System Foundations Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `packages/tokens` as the single source of truth for the Expense Tally design system, and rebind `apps/web` (CSS vars + Tailwind v4 + `next/font`) and `apps/mobile` (`theme.ts` + Expo fonts) to it, replacing the old Finly-v0 token values with the exact values from the `.dc.html` design export.

**Architecture:** A framework-agnostic TS package holds every token as typed constants (values taken verbatim from `Expense Tally Design System/*.dc.html`). Web derives its `:root` CSS vars + Tailwind `@theme` from the package via a small generator; mobile derives its `theme.ts` object from the same package. Tokens flow one way; changing a value happens once. No component or screen is rebuilt here — that is sub-projects 2 (web) and 3 (mobile).

**Tech Stack:** TypeScript (strict, ES2022, bundler resolution), pnpm workspaces + Turborepo, vitest, Next 16 + Tailwind v4 + `next/font`, Expo SDK 54 + `@expo-google-fonts/*`.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-foundations-design.md`

## Global Constraints

- **Commits are gated.** The user controls all commits. Every task's final step is `git add` (staging) and then STOP. Do NOT run `git commit` until the user explicitly authorizes. Commit commands are shown for when authorization is given.
- **Token values are verbatim from source.** The `.dc.html` files win over `docs/design-system.md` and current code. Copy hex/values exactly as listed in this plan.
- **One approved deviation:** `mutedText #6F7168` (AA-safe) is used for small body/placeholder copy; literal `muted #8A8A82` is kept for decorative/large uses only.
- **TypeScript:** strict + `noUncheckedIndexedAccess` (from `tsconfig.base.json`). All new TS extends `../../tsconfig.base.json`.
- **Package scope:** new package is `@expense-tally/tokens` (mirrors `@expense-tally/core`), `private: true`, `type: module`, `main`/`types` → `./src/index.ts`.
- **Next 16:** this is NOT stock Next.js — per `apps/web/AGENTS.md`, read the relevant guide in `node_modules/next/dist/docs/` before writing `next/font` code.
- **Expo SDK 54:** per `apps/mobile/AGENTS.md` + project memory — keep the app on SDK 54; install font packages with `expo install` (not raw `pnpm add`) so versions are SDK-compatible; the font-load gate must not flash a system-font frame.
- **No logic changes.** This is a token/plumbing swap only. Apps must still typecheck and build.

---

## File Structure

**Created:**
- `packages/tokens/package.json` — workspace package manifest
- `packages/tokens/tsconfig.json` — extends base, vitest globals
- `packages/tokens/src/colors.ts` — every color constant
- `packages/tokens/src/type.ts` — font families, weights, text scale, letter-spacing
- `packages/tokens/src/spacing.ts` — 4px spacing scale
- `packages/tokens/src/radius.ts` — radius scale
- `packages/tokens/src/elevation.ts` — shadow strings
- `packages/tokens/src/icons.ts` — Lucide icon metadata + name set
- `packages/tokens/src/css.ts` — web CSS emitters (`buildTokensCss` etc.)
- `packages/tokens/src/index.ts` — re-exports
- `packages/tokens/src/tokens.test.ts` — pins key values to source
- `apps/web/scripts/gen-tokens.mts` — writes the generated CSS from tokens
- `apps/web/src/app/tokens.generated.css` — generated `@theme` + `:root` block

**Modified:**
- `apps/web/package.json` — add `@expense-tally/tokens` dep, `tsx` devDep, `gen:tokens` script
- `apps/web/src/app/globals.css` — import generated tokens, set body from new vars
- `apps/web/src/app/layout.tsx` — swap Geist → Urbanist + JetBrains Mono
- `apps/mobile/package.json` — add `@expense-tally/tokens` dep + font packages
- `apps/mobile/src/lib/theme.ts` — re-derive from tokens (new values + keys)
- `apps/mobile/src/app/_layout.tsx` — load fonts + gate readiness

---

## Task 1: `packages/tokens` package

**Files:**
- Create: `packages/tokens/package.json`, `packages/tokens/tsconfig.json`
- Create: `packages/tokens/src/{colors,type,spacing,radius,elevation,icons,css,index}.ts`
- Test: `packages/tokens/src/tokens.test.ts`

**Interfaces:**
- Produces:
  - `colors` — `Record` of the names in Step 3 (all `string`)
  - `fontFamily`, `fontWeight`, `textStyle`, `textSize`, `letterSpacing` (from `type.ts`)
  - `spacing`, `radius`, `elevation`, `icons`
  - `buildTokensCss(): string`, `buildThemeCss(): string`, `buildRootCss(): string`, `etVars: Record<string,string>` (from `css.ts`)

- [ ] **Step 1: Create the package manifest**

Create `packages/tokens/package.json`:

```json
{
  "name": "@expense-tally/tokens",
  "version": "0.0.1",
  "private": true,
  "type": "module",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "scripts": {
    "test": "vitest run",
    "typecheck": "tsc --noEmit",
    "lint": "prettier --check src"
  },
  "devDependencies": { "vitest": "^3.0.0", "typescript": "^5.7.0" }
}
```

Create `packages/tokens/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "compilerOptions": { "types": ["vitest/globals"] },
  "include": ["src"]
}
```

- [ ] **Step 2: Install so the workspace links the package**

Run: `pnpm install`
Expected: completes; `@expense-tally/tokens` is now a resolvable workspace package.

- [ ] **Step 3: Write `colors.ts`**

Create `packages/tokens/src/colors.ts`:

```ts
export const colors = {
  // Brand
  lime: '#E7FE55',
  powderBlue: '#C5E9F0',
  // Neutrals / surfaces
  black: '#1A1A1A',
  charcoal: '#2B2B2B',
  cream: '#F4F4EC',
  white: '#FFFFFF',
  pageBg: '#E9E9E2',
  // Functional
  positive: '#1C9E77',
  alert: '#EF5A2A',
  muted: '#8A8A82',       // decorative / large muted text (literal source value)
  mutedText: '#6F7168',   // AA-safe small-body muted (approved deviation)
  // Text ramp
  bodySecondary: '#6E6E66',
  label: '#A0A098',
  navIdle: '#4A4A42',
  darkCardMuted: '#9A9A92',
  onCream3A: '#3A3A32',
  // Borders / hairlines
  border: '#ECECE4',
  borderCard: '#EFEFE8',
  borderInput: '#E2E2DA',
  divider: '#F0F0E8',
  dividerRow: '#F4F4EC',
  hairline: '#EAEAE2',
  radioIdle: '#C9C9C0',
  checkboxIdle: '#D4D4CC',
  toggleOff: '#E5E5DE',
  // Link / olive
  olive: '#5B6B12',
  // Chart palette
  chartOlive: '#A9BB3C',
  barStroke: '#BFCF55',
  hatchGrey: '#B8B8B0',
  hatchGreyLight: '#D8D8D0',
  sealMid: '#C6E23A',
  sealPale: '#EAFBA6',
  // Brand marks (list-row card logos)
  mastercardRed: '#EB001B',
  mastercardOrange: '#F79E1B',
  visaBlue: '#1A1F71',
} as const
```

- [ ] **Step 4: Write `type.ts`**

Create `packages/tokens/src/type.ts`:

```ts
export const fontFamily = { sans: 'Urbanist', mono: 'JetBrains Mono' } as const

export const fontWeight = { regular: 400, medium: 500, semibold: 600, bold: 700 } as const

export const textStyle = {
  h01: { size: 48, weight: 600, lineHeight: 1.0 },
  h02: { size: 32, weight: 500, lineHeight: 1.1 },
  body: { size: 16, weight: 400, lineHeight: 1.5 },
} as const

// Sizes actually used across the app mockups.
export const textSize = {
  greeting: 26,
  statLg: 40,
  stat: 34,
  sectionTitle: 18,
  cardTitle: 17,
  nav: 15,
  bodyRow: 15,
  bodyRowSm: 14,
  label: 13,
  labelSm: 12,
  mono: 11,
} as const

export const letterSpacing = {
  tightest: '-0.03em',
  tight: '-0.02em',
  eyebrow: '0.04em',
  menu: '0.06em',
} as const
```

- [ ] **Step 5: Write `spacing.ts`, `radius.ts`, `elevation.ts`, `icons.ts`**

Create `packages/tokens/src/spacing.ts`:

```ts
export const spacing = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const
```

Create `packages/tokens/src/radius.ts`:

```ts
export const radius = { sm: 12, md: 16, lg: 20, xl: 22, xxl: 24, card: 26, xxxl: 28, pill: 9999 } as const
```

Create `packages/tokens/src/elevation.ts`:

```ts
export const elevation = {
  l1: '0 2px 8px rgba(0,0,0,0.05)',
  l2: '0 8px 24px rgba(0,0,0,0.08)',
  l3: '0 18px 50px rgba(0,0,0,0.16)',
} as const
```

Create `packages/tokens/src/icons.ts`:

```ts
export const icons = {
  library: 'lucide',
  defaultStroke: 1.8,
  sizes: { inline: 18, control: 22, grid: 24, feature: 34 },
  names: [
    'house', 'wallet', 'circle-dollar-sign', 'chart-pie', 'bot', 'hand-coins',
    'credit-card', 'landmark', 'bell', 'calendar', 'arrow-up-right', 'chevron-left',
    'chevron-right', 'chevron-down', 'more-vertical', 'ellipsis', 'search', 'mic',
    'check', 'x', 'plus', 'layout-dashboard', 'receipt', 'target', 'layers',
    'shopping-cart', 'clapperboard', 'bus', 'settings', 'user', 'piggy-bank', 'clock',
  ],
} as const
```

- [ ] **Step 6: Write `css.ts`**

Create `packages/tokens/src/css.ts`:

```ts
import { colors } from './colors'
import { radius } from './radius'
import { elevation } from './elevation'

// Legacy --et-* names kept alive so existing apps/web class references keep
// resolving during the sub-project-2 migration; values are remapped to the
// new tokens. Amber warn tokens have no source equivalent (Phase 3D app
// extension) and are preserved verbatim.
export const etVars: Record<string, string> = {
  '--et-bg': colors.pageBg,
  '--et-surface': colors.white,
  '--et-cream': colors.cream,
  '--et-ink': colors.black,
  '--et-pill': colors.charcoal,
  '--et-accent': colors.lime,
  '--et-accent-deep': colors.lime, // no separate deep-lime in the new system
  '--et-info': colors.powderBlue,
  '--et-muted': colors.mutedText,
  '--et-positive': colors.positive,
  '--et-alert': colors.alert,
  '--et-warn': '#E8A13F',
  '--et-warn-deep': '#B8721A',
}

export function buildThemeCss(): string {
  return [
    '@theme {',
    `  --color-lime: ${colors.lime};`,
    `  --color-powder-blue: ${colors.powderBlue};`,
    `  --color-black: ${colors.black};`,
    `  --color-charcoal: ${colors.charcoal};`,
    `  --color-cream: ${colors.cream};`,
    `  --color-page: ${colors.pageBg};`,
    `  --color-positive: ${colors.positive};`,
    `  --color-alert: ${colors.alert};`,
    `  --color-muted: ${colors.muted};`,
    `  --color-muted-text: ${colors.mutedText};`,
    `  --radius-pill: ${radius.pill}px;`,
    `  --shadow-l1: ${elevation.l1};`,
    `  --shadow-l2: ${elevation.l2};`,
    `  --shadow-l3: ${elevation.l3};`,
    `  --font-sans: var(--font-urbanist), 'Urbanist', sans-serif;`,
    `  --font-mono: var(--font-jetbrains-mono), 'JetBrains Mono', monospace;`,
    '}',
  ].join('\n')
}

export function buildRootCss(): string {
  const lines = Object.entries(etVars).map(([k, v]) => `  ${k}: ${v};`).join('\n')
  return `:root {\n${lines}\n}`
}

export function buildTokensCss(): string {
  return `/* GENERATED from @expense-tally/tokens — do not edit by hand. Run: pnpm --filter web gen:tokens */\n${buildThemeCss()}\n\n${buildRootCss()}\n`
}
```

- [ ] **Step 7: Write `index.ts`**

Create `packages/tokens/src/index.ts`:

```ts
export { colors } from './colors'
export { fontFamily, fontWeight, textStyle, textSize, letterSpacing } from './type'
export { spacing } from './spacing'
export { radius } from './radius'
export { elevation } from './elevation'
export { icons } from './icons'
export { etVars, buildThemeCss, buildRootCss, buildTokensCss } from './css'
```

- [ ] **Step 8: Write the failing pinning test**

Create `packages/tokens/src/tokens.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { colors, radius, elevation, icons, buildTokensCss } from './index'

describe('design tokens pinned to source', () => {
  it('brand + surface colors match the .dc.html', () => {
    expect(colors.lime).toBe('#E7FE55')
    expect(colors.powderBlue).toBe('#C5E9F0')
    expect(colors.pageBg).toBe('#E9E9E2')
    expect(colors.cream).toBe('#F4F4EC')
    expect(colors.white).toBe('#FFFFFF')
    expect(colors.black).toBe('#1A1A1A')
    expect(colors.charcoal).toBe('#2B2B2B')
  })

  it('functional colors match the .dc.html', () => {
    expect(colors.positive).toBe('#1C9E77')
    expect(colors.alert).toBe('#EF5A2A')
    expect(colors.muted).toBe('#8A8A82')
    expect(colors.mutedText).toBe('#6F7168') // approved AA-safe deviation
  })

  it('radius + elevation scales match the .dc.html', () => {
    expect(radius.pill).toBe(9999)
    expect(radius.card).toBe(26)
    expect(elevation.l2).toBe('0 8px 24px rgba(0,0,0,0.08)')
  })

  it('icon metadata is present', () => {
    expect(icons.defaultStroke).toBe(1.8)
    expect(icons.names).toContain('wallet')
    expect(icons.names).toContain('hand-coins')
  })

  it('generated CSS carries the new tokens and the legacy var names', () => {
    const css = buildTokensCss()
    expect(css).toContain('--color-lime: #E7FE55;')
    expect(css).toContain('--et-bg: #E9E9E2;')      // legacy name, new value
    expect(css).toContain('--et-pill: #2B2B2B;')    // primary button charcoal
    expect(css).toContain('--et-muted: #6F7168;')   // AA-safe
  })
})
```

- [ ] **Step 9: Run the test to verify it fails**

Run: `pnpm --filter @expense-tally/tokens test`
Expected: FAIL — module resolution / assertions fail until the source files above exist. (If Steps 3–7 are already written, it should PASS; the fail check matters only if the test was written before the sources. Either way, proceed to Step 10.)

- [ ] **Step 10: Run the test to verify it passes**

Run: `pnpm --filter @expense-tally/tokens test`
Expected: PASS — 5 tests green.

- [ ] **Step 11: Typecheck the package**

Run: `pnpm --filter @expense-tally/tokens typecheck`
Expected: no errors.

- [ ] **Step 12: Stage (do NOT commit until the user authorizes)**

```bash
git add packages/tokens pnpm-lock.yaml
# When the user authorizes:
git commit -m "feat(tokens): add @expense-tally/tokens design-token package"
```

---

## Task 2: Web binding (`apps/web`)

**Files:**
- Modify: `apps/web/package.json` (add dep/devDep/script)
- Create: `apps/web/scripts/gen-tokens.mts`
- Create: `apps/web/src/app/tokens.generated.css`
- Modify: `apps/web/src/app/globals.css`
- Modify: `apps/web/src/app/layout.tsx`

**Interfaces:**
- Consumes: `buildTokensCss` from `@expense-tally/tokens` (Task 1)
- Produces: CSS vars `--et-*` (remapped) + Tailwind `@theme` tokens (`bg-lime`, `rounded-pill`, `shadow-l2`, `font-sans`, …); `--font-urbanist` / `--font-jetbrains-mono` from `next/font`

- [ ] **Step 1: Add dependencies and the generate script**

Edit `apps/web/package.json`: add to `dependencies` `"@expense-tally/tokens": "workspace:*"`, add to `devDependencies` `"tsx": "^4.19.0"`, and add to `scripts` `"gen:tokens": "tsx scripts/gen-tokens.mts"`.

Run: `pnpm install`
Expected: completes; `tsx` and the workspace token package are linked into `apps/web`.

- [ ] **Step 2: Create the generator script**

Create `apps/web/scripts/gen-tokens.mts`:

```ts
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { buildTokensCss } from '@expense-tally/tokens'

const out = fileURLToPath(new URL('../src/app/tokens.generated.css', import.meta.url))
writeFileSync(out, buildTokensCss())
console.log(`Wrote ${out}`)
```

- [ ] **Step 3: Generate the CSS**

Run: `pnpm --filter web gen:tokens`
Expected: prints `Wrote .../src/app/tokens.generated.css`; the file exists and contains an `@theme { … }` block and a `:root { … }` block.

- [ ] **Step 4: Verify the generated file carries the new values**

Run: `grep -E "et-bg: #E9E9E2|et-pill: #2B2B2B|color-lime: #E7FE55" apps/web/src/app/tokens.generated.css`
Expected: all three lines match.

- [ ] **Step 5: Rewrite `globals.css` to consume the generated tokens**

Replace the entire contents of `apps/web/src/app/globals.css` with:

```css
@import "tailwindcss";
@import "./tokens.generated.css";

body {
  background: var(--et-bg);
  color: var(--et-ink);
  font-family: var(--font-urbanist), 'Urbanist', sans-serif;
}
```

> If Tailwind v4 does not register the `@theme` block from the imported file (utilities like `bg-lime` fail to generate), fallback: inline the generated `@theme { … }` block directly into `globals.css` above the `:root` import. Re-run the build to confirm.

- [ ] **Step 6: Swap fonts in `layout.tsx`**

First read the font guide: check `node_modules/next/dist/docs/` for the current `next/font/google` usage (per `apps/web/AGENTS.md`). Then replace `apps/web/src/app/layout.tsx` with:

```tsx
import type { Metadata } from "next";
import { Urbanist, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const urbanist = Urbanist({
  variable: "--font-urbanist",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500"],
});

export const metadata: Metadata = {
  title: 'Expense Tally',
  description: 'Snap a receipt, get a categorized expense. Bank matching and QuickBooks sync for solo owners.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${urbanist.variable} ${jetbrainsMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
```

- [ ] **Step 7: Typecheck**

Run: `pnpm --filter web typecheck`
Expected: no errors.

- [ ] **Step 8: Build**

Run: `pnpm --filter web build`
Expected: build succeeds; no CSS/font errors. (The old Geist import is gone; the page background and font now come from the new tokens.)

- [ ] **Step 9: Stage (do NOT commit until the user authorizes)**

```bash
git add apps/web/package.json apps/web/scripts apps/web/src/app/tokens.generated.css apps/web/src/app/globals.css apps/web/src/app/layout.tsx pnpm-lock.yaml
# When the user authorizes:
git commit -m "feat(web): bind design tokens + Urbanist/JetBrains Mono fonts"
```

---

## Task 3: Mobile binding (`apps/mobile`)

**Files:**
- Modify: `apps/mobile/package.json` (add deps)
- Modify: `apps/mobile/src/lib/theme.ts`
- Modify: `apps/mobile/src/app/_layout.tsx`

**Interfaces:**
- Consumes: `colors`, `radius` from `@expense-tally/tokens` (Task 1)
- Produces: `theme` object (keeps existing keys `bg/surface/ink/pill/accent/accentDeep/info/muted/error/errorDeep/warn/warnDeep/radius`; adds `cream/mutedDecorative/positive/font`) so existing screens keep compiling with new values

- [ ] **Step 1: Add the token package + font packages**

Edit `apps/mobile/package.json`: add to `dependencies` `"@expense-tally/tokens": "workspace:*"`. Then install the Expo-compatible font packages (per `apps/mobile/AGENTS.md`, use `expo install` so SDK-54-compatible versions are chosen):

Run: `pnpm --filter mobile exec expo install expo-font @expo-google-fonts/urbanist @expo-google-fonts/jetbrains-mono`
Then: `pnpm install`
Expected: font packages added at SDK-54-compatible versions; workspace token package linked.

- [ ] **Step 2: Re-derive `theme.ts` from tokens**

Replace the entire contents of `apps/mobile/src/lib/theme.ts` with:

```ts
import { colors, radius as r } from '@expense-tally/tokens'

// RN-registered font family names (must match the useFonts keys in _layout.tsx).
export const fontFamily = {
  regular: 'Urbanist_400Regular',
  medium: 'Urbanist_500Medium',
  semibold: 'Urbanist_600SemiBold',
  bold: 'Urbanist_700Bold',
  mono: 'JetBrainsMono_400Regular',
  monoMedium: 'JetBrainsMono_500Medium',
} as const

export const theme = {
  bg: colors.pageBg,            // #E9E9E2 (page background)
  surface: colors.white,        // #FFFFFF (card surface in the new system)
  cream: colors.cream,          // #F4F4EC (canvas / cream surface)
  ink: colors.black,            // #1A1A1A
  pill: colors.charcoal,        // #2B2B2B (primary button)
  accent: colors.lime,          // #E7FE55
  accentDeep: colors.lime,      // no separate deep-lime in the new system
  info: colors.powderBlue,      // #C5E9F0
  muted: colors.mutedText,      // #6F7168 (AA-safe small text)
  mutedDecorative: colors.muted, // #8A8A82 (decorative / large only)
  positive: colors.positive,    // #1C9E77
  error: colors.alert,          // #EF5A2A
  errorDeep: '#B84B23',         // kept from prior palette (app extension)
  // Amber budget "approaching" tokens — Phase 3D app extension, no source equivalent.
  warn: '#E8A13F',
  warnDeep: '#B8721A',
  font: fontFamily,
  radius: {
    sm: r.sm, md: r.md, lg: r.lg, xl: r.xl, xxl: r.xxl, card: r.card, xxxl: r.xxxl, pill: r.pill,
  },
} as const
```

- [ ] **Step 3: Load fonts and gate readiness in `_layout.tsx`**

Replace the entire contents of `apps/mobile/src/app/_layout.tsx` with:

```tsx
import { useEffect, useState } from 'react'
import { Stack, useRouter, useSegments } from 'expo-router'
import type { Session } from '@supabase/supabase-js'
import {
  useFonts,
  Urbanist_400Regular,
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
} from '@expo-google-fonts/urbanist'
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from '@expo-google-fonts/jetbrains-mono'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Urbanist_400Regular,
    Urbanist_500Medium,
    Urbanist_600SemiBold,
    Urbanist_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  })
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setReady(true)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!ready || !fontsLoaded) return
    const onSignIn = segments[0] === 'sign-in'
    if (!session && !onSignIn) router.replace('/sign-in')
    if (session && onSignIn) router.replace('/')
  }, [ready, fontsLoaded, session, segments, router])

  // Do not flash a system-font frame — wait for fonts + auth before rendering UI.
  if (!fontsLoaded || !ready) return null

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}
    />
  )
}
```

- [ ] **Step 4: Typecheck**

Run: `pnpm --filter mobile typecheck`
Expected: no errors. (Existing screens still reference `theme.bg/surface/ink/pill/accent/…`, all still present.)

- [ ] **Step 5: Verify the bundle builds (web export target — no device)**

Run: `pnpm --filter mobile exec expo export --platform web`
Expected: export completes; fonts resolve. (Per project constraint, do NOT attempt a device/simulator run.)

- [ ] **Step 6: Stage (do NOT commit until the user authorizes)**

```bash
git add apps/mobile/package.json apps/mobile/src/lib/theme.ts apps/mobile/src/app/_layout.tsx pnpm-lock.yaml
# When the user authorizes:
git commit -m "feat(mobile): bind design tokens + Urbanist/JetBrains Mono fonts"
```

---

## Self-Review

**Spec coverage:**
- `packages/tokens` with `colors/type/spacing/radius/elevation/icons` → Task 1 ✓
- Web CSS-var + Tailwind `@theme` emitter + `next/font` → Task 2 ✓
- Mobile `theme.ts` re-derivation + Expo fonts + gate → Task 3 ✓
- Accessibility deviation (`mutedText #6F7168`) → colors.ts + pinning test + theme.ts ✓
- Drift guard (unit test pins values to source) → Task 1 Step 8 ✓
- Keep `--et-*` names alive for mid-migration safety → css.ts `etVars` + generated `:root` ✓
- Keep mobile `warn` amber tokens → theme.ts ✓
- Testing: tokens vitest, web typecheck+build, mobile typecheck+export → all tasks ✓
- Open items (remote MCP verify pending `/design-login`; exact Expo font package versions via `expo install`) → noted in Global Constraints / Task 3 Step 1 ✓

**Placeholder scan:** No TBD/TODO; all code blocks are complete and concrete. The only conditional is the Tailwind `@theme`-in-import fallback (Task 2 Step 5), which gives an explicit alternative action, not a placeholder.

**Type consistency:** `buildTokensCss`/`buildThemeCss`/`buildRootCss`/`etVars` names are identical across `css.ts`, `index.ts`, the gen script, and the test. `theme.ts` `font` map keys (`Urbanist_600SemiBold` etc.) match the `useFonts` keys in `_layout.tsx`. `colors`/`radius` import names match `index.ts` exports.
