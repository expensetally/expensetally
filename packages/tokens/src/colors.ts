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
  gaugeBorder: '#DEDED6',
  gaugeSwatchBorder: '#DADAD2',
  comparisonHatchBorder: '#E0E0D8',
  // Brand marks (list-row card logos)
  mastercardRed: '#EB001B',
  mastercardOrange: '#F79E1B',
  visaBlue: '#1A1F71',
  // Opacity overlays (sanctioned: alpha composites of pure black/white/lime — no brand-drift risk)
  blackA06: 'rgba(0,0,0,0.06)',
  blackA08: 'rgba(0,0,0,0.08)',
  blackA14: 'rgba(0,0,0,0.14)',
  blackA40: 'rgba(0,0,0,0.4)',
  limeA15: 'rgba(231,254,85,0.15)',
  alertA10: 'rgba(239,90,42,0.10)',
  blackA28: 'rgba(0,0,0,0.28)', // bar-chart icon-circle border
  blackA50: 'rgba(0,0,0,0.5)',  // area-chart icon-circle border
  // Warm off-white used for chart action buttons (arrow-up-right circle).
  offWhite: '#FBFBF0',
} as const
