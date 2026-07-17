import { View, Text, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'

export type AvatarTone = 'lime' | 'powder' | 'black'

interface AvatarProps {
  tone?: AvatarTone
  size?: number
  children: string // initials, e.g. "R" or "AS"
}

// Source lines 302–307:
// Avatars section shows three sizes: 56px lime (#E7FE55) ink text 20/600
//                                    48px powder (#C5E9F0) ink text 17/600
//                                    40px black (#1A1A1A) white text 15/600
// Default size maps tone → canonical size; caller can override.
const TONE_DEFAULT_SIZE: Record<AvatarTone, number> = {
  lime: 56,
  powder: 48,
  black: 40,
}

// Font size per the source's three canonical sizes (56→20, 48→17, 40→15).
// The proportions aren't a single constant ratio, so map the canonical sizes
// exactly and fall back to a proportional estimate for custom sizes.
const CANONICAL_FONT_SIZE: Record<number, number> = { 56: 20, 48: 17, 40: 15 }
function deriveFontSize(size: number): number {
  return CANONICAL_FONT_SIZE[size] ?? Math.round((size / 56) * 20)
}

export function Avatar({ tone = 'lime', size, children }: AvatarProps) {
  const resolvedSize = size ?? TONE_DEFAULT_SIZE[tone]
  const fontSize = deriveFontSize(resolvedSize)

  const bgColor =
    tone === 'lime'
      ? theme.accent // #E7FE55
      : tone === 'powder'
      ? theme.powderBlue // #C5E9F0
      : theme.ink // #1A1A1A

  const textColor =
    tone === 'black'
      ? theme.surface // white text on dark bg (line 306)
      : theme.ink // ink text on lime/powder (lines 304–305)

  return (
    <View
      style={[
        styles.circle,
        { width: resolvedSize, height: resolvedSize, backgroundColor: bgColor },
      ]}
      accessibilityRole="image"
      accessibilityLabel={`Avatar ${children}`}
    >
      <Text style={[styles.initials, { fontSize, color: textColor }]}>{children}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  circle: {
    borderRadius: 999, // circle
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: {
    fontFamily: theme.font.semibold, // 600 via family name — matches 20/600, 17/600, 15/600
    // fontSize and color applied inline per instance
  },
})
