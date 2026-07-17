import { Pressable, View, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'
import type { IconName } from './icon'

export type IconButtonVariant = 'lime' | 'black' | 'white' | 'bell' | 'more'

interface IconButtonProps {
  variant: IconButtonVariant
  icon: IconName
  onPress: () => void
  accessibilityLabel: string
}

export function IconButton({ variant, icon, onPress, accessibilityLabel }: IconButtonProps) {
  // Derive icon color from variant
  const iconColor =
    variant === 'lime'
      ? theme.ink // lime bg → ink icon (line 239)
      : variant === 'black'
      ? theme.surface // black bg → white icon (line 240)
      : theme.ink // white/bell/more → ink icon (lines 241–243)

  const circleStyle = [
    styles.circle,
    variant === 'lime' && styles.lime,
    variant === 'black' && styles.black,
    (variant === 'white' || variant === 'bell' || variant === 'more') && styles.white,
  ]

  return (
    <Pressable
      onPress={onPress}
      style={circleStyle}
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      <Icon name={icon} size={20} color={iconColor} />
      {/* bell variant: lime notification dot (line 242) */}
      {variant === 'bell' && <View style={styles.bellDot} />}
    </Pressable>
  )
}

// Source lines 239–243:
// lime: 48px circle bg #E7FE55
// black: 48px circle bg #1A1A1A
// white / bell / more: 48px circle bg #fff border 1px #EFEFE8
// bell: + 9×9 lime dot top:8 right:9 with 2px white border
const styles = StyleSheet.create({
  circle: {
    width: 48,
    height: 48,
    borderRadius: 999, // pill/circle
    alignItems: 'center',
    justifyContent: 'center',
  },
  lime: {
    backgroundColor: theme.accent, // #E7FE55
  },
  black: {
    backgroundColor: theme.ink, // #1A1A1A
  },
  white: {
    backgroundColor: theme.surface, // #FFFFFF
    borderWidth: 1,
    borderColor: theme.borderCard, // #EFEFE8
  },
  bellDot: {
    position: 'absolute',
    top: 8,
    right: 9,
    width: 9,
    height: 9,
    borderRadius: 999,
    backgroundColor: theme.accent, // lime dot
    borderWidth: 2,
    borderColor: theme.surface, // white ring separating dot from button bg
  },
})
