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
