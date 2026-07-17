import { Text, View, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'

export type BadgeVariant = 'positive' | 'alert' | 'black' | 'tooltip' | 'tooltipPositive'

interface BadgeProps {
  variant?: BadgeVariant
  children: string
}

const TREND_VARIANTS: BadgeVariant[] = ['positive', 'alert']

export function Badge({ variant = 'black', children }: BadgeProps) {
  const isTrend = TREND_VARIANTS.includes(variant)

  const containerStyle = [
    styles.base,
    variant === 'positive' && styles.positive,
    variant === 'alert' && styles.alert,
    variant === 'black' && styles.black,
    variant === 'tooltip' && styles.tooltip,
    variant === 'tooltipPositive' && styles.tooltipPositive,
  ]

  // Trend badges: 13px; data-tooltip badges: 14px (lines 282–293)
  const fontSize = isTrend ? 13 : 14

  const textColor =
    variant === 'tooltip'
      ? theme.ink // white bg → ink text (line 291)
      : theme.surface // all others → white text

  return (
    <View style={containerStyle}>
      <Text style={[styles.label, { color: textColor, fontSize }]}>{children}</Text>
    </View>
  )
}

// Source lines 282–293:
// positive: bg #1C9E77 white 13/600 pad 7×14 (trend badge)
// alert:    bg #EF5A2A white 13/600 pad 7×14 (trend badge)
// black:    bg #1A1A1A white 14/600 pad 8×16 (data tooltip)
// tooltip:  bg #fff shadow ink text 14/600 pad 8×16 (data tooltip light)
// tooltipPositive: bg #1C9E77 white 14/600 pad 8×16 (data tooltip positive)
const styles = StyleSheet.create({
  base: {
    borderRadius: theme.radius.pill,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Trend badges — 13/600, pad 7×14
  positive: {
    backgroundColor: theme.positive, // #1C9E77
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  alert: {
    backgroundColor: theme.error, // #EF5A2A
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  // Data tooltip badges — 14/600, pad 8×16
  black: {
    backgroundColor: theme.ink, // #1A1A1A
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  tooltip: {
    backgroundColor: theme.surface, // #FFFFFF
    paddingVertical: 8,
    paddingHorizontal: 16,
    // elevation-L2: shadow 0 4px 14px rgba(0,0,0,.12) (line 291)
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.12,
    shadowRadius: 14,
    elevation: 4, // Android shadow equivalent
  },
  tooltipPositive: {
    backgroundColor: theme.positive, // #1C9E77
    paddingVertical: 8,
    paddingHorizontal: 16,
  },
  label: {
    fontFamily: theme.font.semibold, // Urbanist_600SemiBold — weight via family, not fontWeight
    // fontSize set inline per variant (13 trend / 14 tooltip)
  },
})
