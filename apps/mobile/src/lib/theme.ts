import { colors, radius as r } from '@expense-tally/tokens'

// RN-registered font family names (must match the useFonts keys in _layout.tsx).
export const fontFamily = {
  thin: 'Urbanist_100Thin',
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
  gaugeBorder: colors.gaugeBorder,
  gaugeSwatchBorder: colors.gaugeSwatchBorder,
  comparisonHatchBorder: colors.comparisonHatchBorder,
  hairline: colors.hairline,
  // Overlays
  blackA06: colors.blackA06,
  blackA08: colors.blackA08,
  blackA14: colors.blackA14,
  blackA40: colors.blackA40,
  limeA15: colors.limeA15,
  alertA10: colors.alertA10,
  blackA28: colors.blackA28,
  blackA50: colors.blackA50,
  offWhite: colors.offWhite,
  // Brand marks
  mastercardRed: colors.mastercardRed,
  mastercardOrange: colors.mastercardOrange,
  visaBlue: colors.visaBlue,
  font: fontFamily,
  radius: {
    sm: r.sm, md: r.md, lg: r.lg, xl: r.xl, xxl: r.xxl, card: r.card, xxxl: r.xxxl, pill: r.pill,
  },
} as const
