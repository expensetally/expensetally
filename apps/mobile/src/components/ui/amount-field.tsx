// Source: MOBILE.dc.html lines 395–399
// bg #fff · border 1.5px #1A1A1A (focused, theme.ink) · border-radius 16 · pad 18×20
// flex row space-between: value text (semibold ink) + lime caret block (8×20 theme.accent)
// Unfocused: no border / subtle border implied; focused shows 1.5px ink border

import { View, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { AmountText } from './amount-text'

interface AmountFieldProps {
  value: string
  focused?: boolean
}

export function AmountField({ value, focused = false }: AmountFieldProps) {
  return (
    <View style={[styles.container, focused && styles.focused]}>
      <View style={styles.valueWrap}>
        <AmountText style={styles.valueText} numberOfLines={1}>
          {value}
        </AmountText>
      </View>
      {/* Source line 398: lime caret block 8×20 */}
      {focused && <View style={styles.caret} />}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    // Source line 396: bg #fff · radius 16 · pad 18×20 · flex row · space-between
    backgroundColor: theme.surface,
    borderRadius: theme.radius.md, // 16
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    // Default: borderless (visually a white card)
    borderWidth: 1.5,
    borderColor: 'transparent',
  },
  focused: {
    // Source line 396: focus border 1.5px #1A1A1A (theme.ink)
    borderColor: theme.ink,
  },
  valueWrap: {
    flex: 1,
  },
  valueText: {
    // Source line 397: font-size 15 · font-weight 600 · color ink
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
  },
  caret: {
    // Source line 398: width 8 · height 20 · bg #E7FE55 (theme.accent)
    width: 8,
    height: 20,
    backgroundColor: theme.accent,
  },
})
