import { View, Text, Pressable, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'
import { AmountText } from './amount-text'

// Source: MOBILE.dc.html lines 315–327 — DUAL STAT TILE
// White L2 surface card (26-radius, shadow), two stat columns separated by a
// 1px divider (#EFEFE8 = borderCard), and a 52px lime circle arrow button.

interface StatColumn {
  value: string
  label: string
}

interface StatTileProps {
  left: StatColumn
  right: StatColumn
  onPressArrow?: () => void
}

export function StatTile({ left, right, onPressArrow }: StatTileProps) {
  return (
    <View style={styles.card}>
      {/* Left stat column — flex:1 (source line 317–320) */}
      <View style={styles.col}>
        <AmountText style={styles.value} numberOfLines={1}>{left.value}</AmountText>
        <Text style={styles.label} numberOfLines={1}>{left.label}</Text>
      </View>

      {/* Vertical divider — 1px × 48px #EFEFE8 (source line 321) */}
      <View style={styles.divider} />

      {/* Right stat column — flex:1 (source line 322–325) */}
      <View style={styles.col}>
        <AmountText style={styles.value} numberOfLines={1}>{right.value}</AmountText>
        <Text style={styles.label} numberOfLines={1}>{right.label}</Text>
      </View>

      {/* 52px lime arrow circle (source line 326) */}
      <Pressable
        onPress={onPressArrow}
        style={styles.arrowCircle}
        accessibilityRole="button"
        accessibilityLabel="View details"
      >
        <Icon name="arrow-up-right" size={20} color={theme.ink} />
      </Pressable>
    </View>
  )
}

const styles = StyleSheet.create({
  // White card with L2 elevation shadow, 26px radius, horizontal padding 28px (source line 316)
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card, // 26
    paddingVertical: 26,
    paddingHorizontal: 22, // tightened from source 28 to widen the value columns on narrow phones
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14, // tightened from source 20 to widen the value columns
    // L2 elevation: shadow matching source "0 8px 24px rgba(0,0,0,.07)"
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.07,
    shadowRadius: 24,
    elevation: 4, // Android approximate
  },
  col: {
    flex: 1,
  },
  // Value text — source is 40px/600/-.02em, but at 40px two currency values + the
  // arrow overflow a 390px phone and RN wraps the number onto two lines. Sized to
  // 32px so it fits one line on narrow phones; native additionally auto-shrinks
  // (adjustsFontSizeToFit) for longer real-data totals.
  value: {
    fontFamily: theme.font.semibold,
    fontSize: 32,
    color: theme.ink,
    letterSpacing: -0.64, // -.02em × 32px
  },
  // 15px muted label (source line 319: font-size 15, color #8A8A82)
  label: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.mutedDecorative, // #8A8A82
    marginTop: 2,
  },
  // Vertical divider: 1px × 48px #EFEFE8 (source line 321)
  divider: {
    width: 1,
    height: 48,
    backgroundColor: theme.borderCard, // #EFEFE8
  },
  // 52px lime circle, flex:none (source line 326)
  arrowCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: theme.accent, // #E7FE55
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
})
