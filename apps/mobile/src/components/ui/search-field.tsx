// Source: MOBILE.dc.html lines 403–407
// bg #F4F4EC (theme.cream) · radius 100px (pill) · pad 15×20 · gap 12
// search icon (18px muted) + TextInput placeholder (muted)

import { View, TextInput, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'

interface SearchFieldProps {
  value: string
  onChangeText: (text: string) => void
  placeholder?: string
}

export function SearchField({ value, onChangeText, placeholder = 'Search transactions' }: SearchFieldProps) {
  return (
    <View style={styles.container}>
      {/* Source line 405: search icon 18px #8A8A82 (theme.mutedDecorative) */}
      <Icon name="search" size={18} color={theme.mutedDecorative} />
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={theme.mutedDecorative}
        style={styles.input}
        accessibilityRole="search"
        returnKeyType="search"
      />
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    // Source line 404: bg #F4F4EC · radius 100px · pad 15×20 · flex row · gap 12
    backgroundColor: theme.cream,
    borderRadius: theme.radius.pill,
    paddingVertical: 15,
    paddingHorizontal: 20,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  input: {
    // Source line 406: font-size 15 · color muted when placeholder
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.ink,
    flex: 1,
    // Remove default TextInput padding/margin on Android
    padding: 0,
    margin: 0,
  },
})
