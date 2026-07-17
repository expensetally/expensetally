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
    `  --color-body-secondary: ${colors.bodySecondary};`,
    `  --color-label: ${colors.label};`,
    `  --color-nav-idle: ${colors.navIdle};`,
    `  --color-dark-card-muted: ${colors.darkCardMuted};`,
    `  --color-border: ${colors.border};`,
    `  --color-border-card: ${colors.borderCard};`,
    `  --color-border-input: ${colors.borderInput};`,
    `  --color-divider: ${colors.divider};`,
    `  --color-divider-row: ${colors.dividerRow};`,
    `  --color-checkbox-idle: ${colors.checkboxIdle};`,
    `  --color-olive: ${colors.olive};`,
    `  --color-black-a06: ${colors.blackA06};`,
    `  --color-black-a08: ${colors.blackA08};`,
    `  --color-black-a14: ${colors.blackA14};`,
    `  --color-black-a40: ${colors.blackA40};`,
    `  --color-lime-a15: ${colors.limeA15};`,
    `  --radius-sm: ${radius.sm}px;`,
    `  --radius-md: ${radius.md}px;`,
    `  --radius-lg: ${radius.lg}px;`,
    `  --radius-xl: ${radius.xl}px;`,
    `  --radius-xxl: ${radius.xxl}px;`,
    `  --radius-card: ${radius.card}px;`,
    `  --radius-xxxl: ${radius.xxxl}px;`,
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
