# Design System — Sub-project 1: Foundations (`packages/tokens` + bindings)

**Date:** 2026-07-16
**Status:** Design — awaiting user review
**Source of truth:** `Expense Tally Design System/Expense Tally Design System.dc.html` (mobile) and `Expense Tally Web Design System.dc.html` (web), read line-by-line 2026-07-16. Both share one visual language ("Finly"): Urbanist type, electric-lime accent, cream surfaces, Lucide icons.

This supersedes the sampled palette in `docs/design-system.md` and the current in-code tokens (`apps/web/src/app/globals.css`, `apps/mobile/src/lib/theme.ts`), which were derived from angled screenshot mockups. The `.dc.html` files are authored, exact values — they win.

## Context

This is the first of three sub-projects. It is the shared foundation the other two consume:

1. **Foundations** — this spec: `packages/tokens` + web/mobile binding + fonts.
2. Web design system — `apps/web` shell, screens, components, aspirational placeholder screens, `/design-system` reference route.
3. Mobile design system — `apps/mobile` theme, components, screens, aspirational placeholder screens, reference screen.

Both apps currently duplicate tokens (web CSS vars, mobile `theme.ts` object) with the older Finly-v0 values. This sub-project replaces both with a single generated-from-source token package.

## Goals

- One framework-agnostic source of truth for every design token, values taken verbatim from the `.dc.html`.
- Web binding: CSS custom properties + Tailwind v4 `@theme`, fonts via `next/font`.
- Mobile binding: `theme.ts` re-derived from the same tokens, fonts via `@expo-google-fonts/*`.
- No behavioral change to app logic; this is a token/plumbing swap. Apps continue to typecheck and build.

## Non-goals

- Rebuilding components or screens (sub-projects 2 and 3).
- Changing any data, query, or business logic.
- Committing anything (user controls commits).

## Architecture

### `packages/tokens/` (new workspace package)

Follows the existing `packages/core` pattern (TS, built/consumed via workspace protocol, no runtime deps). Pure constants + a few derived helpers. No React, no RN, no DOM — so both apps and any tooling can import it.

```
packages/tokens/
  package.json          # name @expense-tally/tokens (match core's scope), main -> src/index.ts
  tsconfig.json
  src/
    colors.ts
    type.ts
    spacing.ts
    radius.ts
    elevation.ts
    icons.ts
    index.ts            # re-exports all
```

Each unit has one purpose, is independently readable, and exposes plain typed constants. Consumers depend only on the exported names, not internals.

#### `colors.ts`

Semantic names → exact hex from source. Grouped:

**Brand**
- `lime` `#E7FE55` — primary CTAs, active bars, highlights, brand
- `powderBlue` `#C5E9F0` — secondary/supporting cards, calm surfaces

**Neutrals / surfaces**
- `black` `#1A1A1A` — primary text, active nav, dark cards
- `charcoal` `#2B2B2B` — primary button fill
- `cream` `#F4F4EC` — canvas / cream surface
- `white` `#FFFFFF` — card surface
- `pageBg` `#E9E9E2` — outermost page background (body)

**Functional**
- `positive` `#1C9E77`
- `alert` `#EF5A2A`
- `muted` `#8A8A82` — decorative / large muted text (literal source value)
- `mutedText` `#6F7168` — **AA-safe** small-body muted (carried-forward accessibility rule; see below)

**Text & border ramp** (all present in source)
- text: `bodySecondary #6E6E66`, `label #A0A098`, `navIdle #4A4A42`, `darkCardMuted #9A9A92`, `onCream3A #3A3A32`
- borders: `border #ECECE4`, `borderCard #EFEFE8`, `borderInput #E2E2DA`, `divider #F0F0E8`, `dividerRow #F4F4EC`, `hairline #EAEAE2`, `radioIdle #C9C9C0`, `checkboxIdle #D4D4CC`
- toggle-off track `#E5E5DE`
- link/olive hover `#5B6B12`, "see all" link `#5B6B12`

**Chart palette** (data-viz only)
- `olive #A9BB3C` (45° hatch stroke), `barStroke #BFCF55`, `hatchGrey #B8B8B0`, `hatchGreyLight #D8D8D0`
- success seal: `sealMid #C6E23A`, `sealPale #EAFBA6`

**Brand marks** (card logos, used only in list-row samples)
- `mastercardRed #EB001B`, `mastercardOrange #F79E1B`, `visaBlue #1A1F71`

> Accessibility note (carried from `docs/design-system.md` rule #5): the literal `muted #8A8A82` on `cream #F4F4EC` is borderline for small text. `mutedText #6F7168` is the AA-safe variant to use for small body/placeholder copy; `#8A8A82` remains for decorative and large (≥18px/600) uses. This is the single intentional deviation from the source, approved 2026-07-16.

#### `type.ts`

- Families: `sans: 'Urbanist'`, `mono: 'JetBrains Mono'`.
- Weights: `regular 400`, `medium 500`, `semibold 600`, `bold 700`.
- Named scale from source foundations: `h01 { size 48, weight 600, lineHeight 1.0 }`, `h02 { 32, 500, 1.1 }`, `body { 16, 400, 1.5 }`.
- App-usage sizes actually present in the mockups (kept as a `text` map so components don't hardcode): `greeting 26/600`, `statLg 40/600`, `stat 34/600`, `sectionTitle 18/600`, `cardTitle 17/600`, `nav 15/500-600`, `bodyRow 14–15`, `label 12–13/600`, `mono 11`.
- Letter-spacing tokens seen: headings `-0.02em` / `-0.03em`; eyebrow labels `+0.04em`; MENU label `+0.06em`.

#### `spacing.ts`

4px base scale: `xs 4`, `sm 8`, `md 16`, `lg 24`, `xl 32`. (Component-level paddings like 22/26/28 are composed by consumers, not new base steps.)

#### `radius.ts`

`sm 12`, `md 16`, `lg 20`, `xl 22`, `xxl 24`, `card 26`, `xxxl 28`, `pill 9999`.

#### `elevation.ts`

- `l1 '0 2px 8px rgba(0,0,0,.05)'` — resting card
- `l2 '0 8px 24px rgba(0,0,0,.08)'` — floating / nav
- `l3 '0 18px 50px rgba(0,0,0,.16)'` — modal / sheet

(Mobile binding converts these to RN `shadow*` / `elevation` props in the mobile theme; the string form is the web source.)

#### `icons.ts`

- `library: 'lucide'`, `defaultStroke: 1.8`, `sizes { inline 18, control 22, grid 24, feature 34 }`.
- `names`: the exact set used across both files — `house, wallet, circle-dollar-sign, chart-pie, bot, hand-coins, credit-card, landmark, bell, calendar, arrow-up-right, chevron-left, chevron-right, chevron-down, more-vertical, ellipsis, search, mic, check, x, plus, layout-dashboard, receipt, target, layers, shopping-cart, clapperboard, bus, settings, user, piggy-bank, clock`.

### Web binding — `apps/web`

- **Generated CSS** — replace the `:root` block in `apps/web/src/app/globals.css` with variables derived from `packages/tokens` (`--et-*` naming kept so existing class references keep resolving during the sub-project-2 migration; old names that no longer map get updated in sub-project 2). Body background → `pageBg`, text → `black`.
- **Tailwind v4** — expose tokens through `@theme` so utilities (`bg-lime`, `rounded-pill`, `shadow-l2`, etc.) are available for the component rebuild in sub-project 2.
- **Fonts** — `next/font/google` for Urbanist (400/500/600/700) and JetBrains Mono (400/500), wired in `apps/web/src/app/layout.tsx`, exposed as CSS vars `--font-sans` / `--font-mono`. (Follows `apps/web/AGENTS.md`: check the versioned `next/font` docs in `node_modules/next/dist/docs/` before writing.)
- A tiny generation approach: `packages/tokens` exports the raw values; the web layer has a small module that emits the CSS-var map, so values never drift from source.

### Mobile binding — `apps/mobile`

- **`theme.ts`** — re-derived from `packages/tokens`: same object shape the existing code imports (`bg`, `surface`, `ink`, `pill`, `accent`, `info`, `muted`, `error`, `warn`, `radius`, …) so existing screens keep compiling, but values map to the new tokens:
  - `bg → pageBg #E9E9E2`, `surface → white #FFFFFF` (new card surface), add `cream #F4F4EC`, `ink → black #1A1A1A`, `pill → charcoal #2B2B2B`, `accent → lime`, `info → powderBlue #C5E9F0`, `muted → mutedText #6F7168`, `error → alert #EF5A2A`, add `positive #1C9E77`.
  - Keep the `warn`/`warnDeep` amber budget tokens (Phase 3D addition, no source equivalent) — documented as an app-specific extension.
  - `radius` gains the fuller scale from `radius.ts`.
  - Full renaming to semantic keys happens in sub-project 3; this sub-project keeps the shape stable and only changes values + adds new keys.
- **Fonts** — load Urbanist + JetBrains Mono via `@expo-google-fonts/urbanist` + `@expo-google-fonts/jetbrains-mono` (or `expo-font` with local files) in `apps/mobile/src/app/_layout.tsx`, gated so UI waits for fonts. (Follows `apps/mobile/AGENTS.md`: verify against the pinned Expo SDK 54 docs; SDK-54 constraints from project memory still apply.)

## Data flow

`packages/tokens` (constants) → web CSS-var/Tailwind emitter → `globals.css` / Tailwind theme → web components.
`packages/tokens` (constants) → mobile `theme.ts` mapper → RN `StyleSheet` → mobile components.

Tokens flow one way. Neither app writes back. Changing a value happens once, in `packages/tokens`.

## Error handling / edge cases

- **Font load failure (mobile):** keep the existing session-gate pattern — render nothing (or a neutral splash) until fonts resolve; never flash a system-font frame. Fall back to system sans if the font package fails so the app still renders.
- **Value drift:** because both bindings derive from the one package, a mismatch is a build/type error, not a silent visual bug. A unit test asserts a sample of key tokens (`lime`, `pageBg`, `charcoal`, `positive`) equal their source hex, so an accidental edit is caught.
- **Old class references (web):** keeping `--et-*` var names alive means existing components don't break mid-migration; sub-project 2 removes any dead names.

## Testing

- `packages/tokens`: a vitest suite asserting the exact hex/values of a representative set of tokens against this spec (guards accidental edits). Follows the `packages/core` vitest setup.
- `apps/web`: `pnpm --filter web typecheck` + `next build` succeed; `/` and an existing `(app)` route render with the new page background/fonts (visual smoke).
- `apps/mobile`: `pnpm --filter mobile typecheck` + `expo export` (web target) succeed; fonts load. No device run (project constraint).
- Manual: side-by-side of `packages/tokens` values vs the `.dc.html` source (the values in this spec are that diff, pre-computed).

## Units & boundaries (isolation check)

- `packages/tokens/src/colors.ts` — *what:* every color constant; *use:* `import { colors } from '@expense-tally/tokens'`; *deps:* none.
- `type.ts`, `spacing.ts`, `radius.ts`, `elevation.ts`, `icons.ts` — same shape, single concern each, no deps.
- web emitter — *what:* turns tokens into CSS vars/Tailwind theme; *deps:* `packages/tokens` only.
- mobile mapper (`theme.ts`) — *what:* turns tokens into the RN theme object; *deps:* `packages/tokens` only.

Each is understandable and testable without reading the others.

## Open items

- Remote verification via `claude_design` MCP is pending user `/design-login`; local export is complete and authoritative in the meantime.
- Exact npm package names for the Expo Google Fonts packages to be pinned against SDK 54 at implementation time.
