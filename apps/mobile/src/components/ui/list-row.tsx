import React from 'react'
import { View, Text, Pressable, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { colors } from '@expense-tally/tokens'

// Source: MOBILE.dc.html lines 351–362 — ACCOUNT SELECTOR ROWS
//
// selected (dark) row — source line 353:
//   bg #1A1A1A, radius 22, pad 18×20, gap 16
//   leading: 46px circle, limeA15 bg, ink icon → lime icon color (#E7FE55)
//   title: 16/600 white; subtitle: 13 #9A9A92, mt 2
//   radio: 22px circle, border 6px solid #E7FE55, bg #1A1A1A
//
// idle row — source line 358:
//   bg #F4F4EC (cream), same radius/pad/gap
//   leading: 46px circle, explicit bg (caller passes leading node)
//   title: 16/600 ink; subtitle: 13 #8A8A82, mt 2
//   radio: 22px circle, border 1.5px solid #C9C9C0 (colors.radioIdle — not in theme)
//
// NOTE: colors.radioIdle (#C9C9C0) is sourced from @expense-tally/tokens colors directly,
// as it is not re-exported via theme. Value confirmed in packages/tokens/src/colors.ts line 29.

interface ListRowProps {
  selected?: boolean
  leading: React.ReactNode
  title: string
  subtitle: string
  trailing?: React.ReactNode
  onPress: () => void
  accessibilityLabel?: string
}

export function ListRow({
  selected = false,
  leading,
  title,
  subtitle,
  trailing,
  onPress,
  accessibilityLabel,
}: ListRowProps) {
  const cardBg = selected ? theme.ink : theme.cream
  const titleColor = selected ? theme.surface : theme.ink
  const subtitleColor = selected ? theme.darkCardMuted : theme.mutedDecorative // #9A9A92 vs #8A8A82

  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { backgroundColor: cardBg }]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? title}
      accessibilityState={{ selected }}
    >
      {/* Leading node (e.g. 46px icon circle) */}
      <View style={styles.leadingSlot}>{leading}</View>

      {/* Text block — flex:1 */}
      <View style={styles.textBlock}>
        <Text style={[styles.title, { color: titleColor }]}>{title}</Text>
        <Text style={[styles.subtitle, { color: subtitleColor }]}>{subtitle}</Text>
      </View>

      {/* Trailing slot or default radio affordance */}
      {trailing ?? (
        <View
          style={[
            styles.radio,
            selected
              ? styles.radioSelected // 6px lime border on ink bg (source line 356)
              : styles.radioIdle,    // 1.5px #C9C9C0 border (source line 361)
          ]}
        />
      )}
    </Pressable>
  )
}

const styles = StyleSheet.create({
  // Row card: 22-radius, 18v/20h, row, centered, gap 16 (source lines 353/358)
  row: {
    borderRadius: theme.radius.xl, // 22
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  // Leading slot: flex:none so it doesn't shrink (icon circle lives here)
  leadingSlot: {
    flexShrink: 0,
  },
  // Text block: flex:1, shrinks to fill space
  textBlock: {
    flex: 1,
  },
  // title: 16/600 (source lines 355/360)
  title: {
    fontFamily: theme.font.semibold,
    fontSize: 16,
  },
  // subtitle: 13, mt 2 (source lines 355/360)
  subtitle: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    marginTop: 2,
  },
  // Radio base: 22px circle, flex:none (source lines 356/361)
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    flexShrink: 0,
  },
  // Selected: 6px solid lime border, ink background (source line 356)
  radioSelected: {
    borderWidth: 6,
    borderColor: theme.accent, // #E7FE55
    backgroundColor: theme.ink,
  },
  // Idle: 1.5px solid #C9C9C0 (colors.radioIdle — not in theme) (source line 361)
  radioIdle: {
    borderWidth: 1.5,
    borderColor: colors.radioIdle, // #C9C9C0 from @expense-tally/tokens
  },
})
