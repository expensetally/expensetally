import { View, Text, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'

export type LegendDotVariant = 'lime' | 'powder' | 'hatch'

interface LegendDotProps {
  variant: LegendDotVariant
  children: string
}

export function LegendDot({ variant, children }: LegendDotProps) {
  return (
    <View style={styles.row}>
      {/* Swatch — 14×14 circle for lime/powder, rounded rect with hatch pattern for hatch */}
      <View style={[styles.swatch, swatchStyle(variant)]} />
      <Text style={styles.label}>{children}</Text>
    </View>
  )
}

function swatchStyle(variant: LegendDotVariant): object {
  switch (variant) {
    case 'lime':
      // line 297: 14×14 circle bg #E7FE55
      return { backgroundColor: theme.accent, borderRadius: 999 }
    case 'powder':
      // line 298: 14×14 circle bg #C5E9F0
      return { backgroundColor: theme.powderBlue, borderRadius: 999 }
    case 'hatch':
      // line 299: 14×14 borderRadius 4 hatch pattern bg #D8D8D0
      // RN doesn't support CSS repeating-linear-gradient; approximate with
      // a muted grey fill + a small border-radius to signal "incomplete"
      return { backgroundColor: theme.hatchGrey, borderRadius: 4 }
  }
}

// Source lines 297–299:
// Each legend item: inline-flex align-items:center gap:8 font-size:14 font-weight:500
// Swatch is 14×14; lime/powder are circles (border-radius:50%);
// hatch uses a diagonal stripe CSS gradient approximated with hatchGrey fill + radius 4.
const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  swatch: {
    width: 14,
    height: 14,
  },
  label: {
    fontFamily: theme.font.medium, // 500 weight via family name (line 297–299: font-weight:500)
    fontSize: 14,
    color: theme.ink,
  },
})
