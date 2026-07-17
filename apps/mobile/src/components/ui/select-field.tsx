// Source: MOBILE.dc.html lines 387–391
// bg #F4F4EC (theme.cream) · border-radius 16 · pad 18×20
// flex row, space-between: placeholder text (muted) + chevron-down icon (ink)

import { Pressable, Text, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'

interface SelectFieldProps {
  value?: string
  placeholder?: string
  onPress: () => void
  accessibilityLabel?: string
}

export function SelectField({ value, placeholder = 'Select…', onPress, accessibilityLabel }: SelectFieldProps) {
  const displayText = value || placeholder
  const isPlaceholder = !value

  return (
    <Pressable
      onPress={onPress}
      style={styles.container}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? displayText}
    >
      <Text style={[styles.text, isPlaceholder && styles.placeholderText]} numberOfLines={1}>
        {displayText}
      </Text>
      <Icon name="chevron-down" size={18} color={theme.ink} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  container: {
    // Source line 388: bg #F4F4EC · radius 16 · pad 18×20 · flex row · space-between
    backgroundColor: theme.cream,
    borderRadius: theme.radius.md, // 16
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  text: {
    fontFamily: theme.font.medium,
    fontSize: 15,
    color: theme.ink,
    flex: 1,
    marginRight: 8,
  },
  placeholderText: {
    // Source line 389: placeholder color #8A8A82 (theme.mutedDecorative)
    color: theme.mutedDecorative,
  },
})
