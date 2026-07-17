import { Pressable, Text, View, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'
import type { IconName } from './icon'

export type ButtonVariant = 'primary' | 'secondary' | 'accent'

interface ButtonProps {
  variant?: ButtonVariant
  icon?: IconName
  onPress: () => void
  disabled?: boolean
  fullWidth?: boolean
  children: string
  accessibilityLabel?: string
}

export function Button({
  variant = 'primary',
  icon,
  onPress,
  disabled = false,
  fullWidth = true,
  children,
  accessibilityLabel,
}: ButtonProps) {
  const containerStyle = [
    styles.base,
    fullWidth && styles.fullWidth,
    variant === 'primary' && styles.primary,
    variant === 'secondary' && styles.secondary,
    variant === 'accent' && styles.accent,
    disabled && styles.disabled,
  ]

  const textColor =
    variant === 'primary'
      ? theme.surface
      : variant === 'secondary'
      ? theme.ink
      : theme.ink // accent: lime bg, ink text

  const iconColor = textColor

  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={containerStyle}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? children}
      accessibilityState={{ disabled }}
    >
      {icon && (
        <View style={styles.iconWrap}>
          <Icon name={icon} size={20} color={iconColor} />
        </View>
      )}
      <Text style={[styles.label, { color: textColor }]}>{children}</Text>
    </Pressable>
  )
}

// Source: line 227–228 — bg #2B2B2B · h 60 · radius pill · 16/600
// Source: line 232–233 — bg #FFF · h 60 · radius pill · 16/600
// Accent: lime bg (#E7FE55) ink text, same geometry
const styles = StyleSheet.create({
  base: {
    height: 60,
    borderRadius: theme.radius.pill,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
  },
  fullWidth: {
    alignSelf: 'stretch',
  },
  primary: {
    backgroundColor: theme.pill, // #2B2B2B
  },
  secondary: {
    backgroundColor: theme.surface, // #FFFFFF
  },
  accent: {
    backgroundColor: theme.accent, // #E7FE55
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    fontFamily: theme.font.semibold, // 600 via family name — not fontWeight
    fontSize: 16,
  },
  iconWrap: {
    marginRight: 8,
  },
})
