/**
 * PreviewBanner — small pill marking a non-live, sample-data surface.
 *
 * Token-only styling (no raw hex / rgba). Uses theme.powderBlue background,
 * theme.navIdle text, and a lucide Icon. Mirror of the web PreviewBanner.
 */

import { View, Text, StyleSheet } from 'react-native'
import { theme } from '../lib/theme'
import { Icon } from './ui/icon'

interface PreviewBannerProps {
  label?: string
}

export function PreviewBanner({ label = 'Preview — sample data' }: PreviewBannerProps) {
  return (
    <View style={styles.pill}>
      <Icon name="sparkles" size={13} color={theme.navIdle} strokeWidth={2} />
      <Text style={styles.text}>{label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.powderBlue,
    borderRadius: theme.radius.pill,
    paddingVertical: 5,
    paddingHorizontal: 12,
    alignSelf: 'flex-start',
  },
  text: {
    fontFamily: theme.font.semibold,
    fontSize: 12,
    color: theme.navIdle,
    letterSpacing: 0.1,
  },
})
