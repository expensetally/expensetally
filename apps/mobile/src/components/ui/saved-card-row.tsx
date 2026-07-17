import { View, Text, Pressable, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { colors } from '@expense-tally/tokens'

// Source: MOBILE.dc.html lines 365–376 — SAVED CARD ROW
//
// selected (dark) row — source line 367:
//   bg #1A1A1A, radius 22, pad 16v/20h, gap 16
//   brand chip: 46×34px, radius 8, bg #F4F4EC (cream)
//   Mastercard mark: two 15px circles, red (#EB001B) left, orange (#F79E1B) right, -6px overlap
//   card name: 16/600 white; masked: 13 #9A9A92, mt 2, letter-spacing 1
//   radio: 22px, border 6px lime, bg ink (source line 370)
//
// idle (cream) row — source line 372:
//   bg #F4F4EC, same radius/pad/gap
//   brand chip: 46×34px, radius 8, bg #fff (white)
//   Visa mark: italic bold "VISA" 12px in #1A1F71 (visaBlue)
//   card name: 16/600 ink; masked: 13 #8A8A82, mt 2, letter-spacing 1
//   radio: 22px, border 1.5px #C9C9C0 (colors.radioIdle — not in theme) (source line 375)
//
// IMPORTANT: This component only renders passed props (masked number display).
// No card numbers are stored here — `masked` is a display-only prop (e.g. "•••• 4242").

export type CardBrand = 'mastercard' | 'visa'

interface SavedCardRowProps {
  brand: CardBrand
  masked: string       // display-only masked number, e.g. "•••• •••• •••• 4242"
  selected?: boolean
  onPress: () => void
  accessibilityLabel?: string
}

export function SavedCardRow({
  brand,
  masked,
  selected = false,
  onPress,
  accessibilityLabel,
}: SavedCardRowProps) {
  const cardBg = selected ? theme.ink : theme.cream
  const titleColor = selected ? theme.surface : theme.ink
  const maskedColor = selected ? theme.darkCardMuted : theme.mutedDecorative // #9A9A92 vs #8A8A82
  const chipBg = selected ? theme.cream : theme.surface // cream chip on dark; white chip on cream

  const brandName = brand === 'mastercard' ? 'Mastercard' : 'Visa Card'

  return (
    <Pressable
      onPress={onPress}
      style={[styles.row, { backgroundColor: cardBg }]}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? `${brandName} ${masked}`}
      accessibilityState={{ selected }}
    >
      {/* Brand chip: 46×34px, radius 8 (source lines 368/373) */}
      <View style={[styles.chip, { backgroundColor: chipBg }]}>
        {brand === 'mastercard' ? (
          // Mastercard: two overlapping 15px circles (source line 368)
          // red circle left, orange circle right with -6px left margin (overlap)
          <MastercardMark />
        ) : (
          // Visa: italic bold wordmark "VISA" in visaBlue (source line 373)
          <VisaMark />
        )}
      </View>

      {/* Text block: flex:1 */}
      <View style={styles.textBlock}>
        <Text style={[styles.cardName, { color: titleColor }]}>{brandName}</Text>
        <Text style={[styles.masked, { color: maskedColor }]}>{masked}</Text>
      </View>

      {/* Radio affordance (same pattern as ListRow) */}
      <View
        style={[
          styles.radio,
          selected
            ? styles.radioSelected // 6px lime border on ink bg (source line 370)
            : styles.radioIdle,    // 1.5px #C9C9C0 (source line 375)
        ]}
      />
    </Pressable>
  )
}

// Mastercard dual-circle mark (source line 368):
// Two 15px circles, overlapping by 6px (margin-left: -6px on right circle)
// Left: mastercardRed (#EB001B); Right: mastercardOrange (#F79E1B)
function MastercardMark() {
  return (
    <View style={mcStyles.wrapper}>
      <View style={[mcStyles.circle, { backgroundColor: theme.mastercardRed }]} />
      <View style={[mcStyles.circle, mcStyles.rightCircle, { backgroundColor: theme.mastercardOrange }]} />
    </View>
  )
}

const mcStyles = StyleSheet.create({
  wrapper: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  circle: {
    width: 15,
    height: 15,
    borderRadius: 7.5,
  },
  rightCircle: {
    marginLeft: -6, // overlap (source: "margin-left:-6px")
  },
})

// Visa wordmark (source line 373): italic bold 12px #1A1F71 text "VISA"
function VisaMark() {
  return (
    <Text style={visaStyles.wordmark}>VISA</Text>
  )
}

const visaStyles = StyleSheet.create({
  // Source: font-size 12, font-weight 700, font-style italic, color #1A1F71 (visaBlue)
  wordmark: {
    fontFamily: theme.font.bold, // 700 via RN font family
    fontSize: 12,
    fontStyle: 'italic',
    color: theme.visaBlue, // #1A1F71
    letterSpacing: 0,
  },
})

const styles = StyleSheet.create({
  // Row card: 22-radius, 16v/20h, row, centered, gap 16 (source lines 367/372)
  row: {
    borderRadius: theme.radius.xl, // 22
    paddingVertical: 16,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  // Brand chip: 46×34px, 8px radius (source lines 368/373)
  chip: {
    width: 46,
    height: 34,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  // Text block: fills remaining space
  textBlock: {
    flex: 1,
  },
  // Card name: 16/600 (source lines 369/374)
  cardName: {
    fontFamily: theme.font.semibold,
    fontSize: 16,
  },
  // Masked number: 13, mt 2, letter-spacing 1 (source lines 369/374)
  masked: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    marginTop: 2,
    letterSpacing: 1,
  },
  // Radio base: 22px circle, flex:none (source lines 370/375)
  radio: {
    width: 22,
    height: 22,
    borderRadius: 11,
    flexShrink: 0,
  },
  // Selected: 6px solid lime on ink bg (source line 370)
  radioSelected: {
    borderWidth: 6,
    borderColor: theme.accent, // #E7FE55
    backgroundColor: theme.ink,
  },
  // Idle: 1.5px #C9C9C0 (colors.radioIdle from @expense-tally/tokens) (source line 375)
  radioIdle: {
    borderWidth: 1.5,
    borderColor: colors.radioIdle, // #C9C9C0
  },
})
