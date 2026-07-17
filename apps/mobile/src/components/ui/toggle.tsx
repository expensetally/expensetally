// Source: MOBILE.dc.html lines 410–413
// Track 52×30 · radius pill
// ON:  bg #E7FE55 (theme.accent) · knob right (top:3 right:3) · 24×24 · radius 50% · bg #1A1A1A (theme.ink)
// OFF: bg #E5E5DE (colors.toggleOff) · knob left  (top:3 left:3) · 24×24 · radius 50% · bg #fff (theme.surface)

import { Pressable, View, StyleSheet } from 'react-native'
import { colors } from '@expense-tally/tokens'
import { theme } from '../../lib/theme'

interface ToggleProps {
  value: boolean
  onValueChange: (next: boolean) => void
  accessibilityLabel?: string
}

export function Toggle({ value, onValueChange, accessibilityLabel }: ToggleProps) {
  return (
    <Pressable
      onPress={() => onValueChange(!value)}
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      accessibilityLabel={accessibilityLabel}
      style={[styles.track, value ? styles.trackOn : styles.trackOff]}
    >
      <View style={[styles.knob, value ? styles.knobOn : styles.knobOff]} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  track: {
    // Source line 412–413: width 52 · height 30 · radius 100px
    width: 52,
    height: 30,
    borderRadius: theme.radius.pill,
    // Position knob absolutely
    position: 'relative',
  },
  trackOn: {
    // Source line 412: bg #E7FE55 (theme.accent)
    backgroundColor: theme.accent,
  },
  trackOff: {
    // Source line 413: bg #E5E5DE (colors.toggleOff — a dedicated light-grey token,
    // NOT onCream3A which is the dark #3A3A32 chart-axis color).
    backgroundColor: colors.toggleOff,
  },
  knob: {
    // Source line 412–413: 24×24 · radius 50%
    position: 'absolute',
    width: 24,
    height: 24,
    borderRadius: 12,
    top: 3,
  },
  knobOn: {
    // Source line 412: right 3 · bg #1A1A1A (theme.ink)
    right: 3,
    backgroundColor: theme.ink,
  },
  knobOff: {
    // Source line 413: left 3 · bg #fff (theme.surface)
    left: 3,
    backgroundColor: theme.surface,
  },
})
