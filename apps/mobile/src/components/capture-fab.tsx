/**
 * CaptureFab — Floating camera action button.
 *
 * Sits above the BottomNav (position absolute, bottom-right) and navigates
 * to /capture on press. Token-styled: lime circle (theme.accent) with a
 * camera icon (theme.ink). 64px touch target meets the 48px minimum.
 *
 * Usage:
 *   <CaptureFab />
 *
 * The component is self-positioning via absolute layout so the parent only
 * needs `position: 'relative'` (the default View behavior is fine).
 *
 * Bottom offset: BottomNav circles sit at bottom:32, each 56px tall →
 * top edge of nav ≈ bottom:88. FAB sits at bottom:96 to clear the nav
 * with an 8px gap, right:20 for screen margin.
 */

import { Pressable, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import { Icon } from './ui/icon'

export function CaptureFab() {
  const router = useRouter()

  return (
    <Pressable
      style={({ pressed }) => [styles.fab, pressed && styles.fabPressed]}
      onPress={() => router.push('/capture')}
      accessibilityRole="button"
      accessibilityLabel="Capture receipt"
      accessibilityHint="Opens the camera to scan a receipt"
    >
      <Icon name="camera" size={26} color={theme.ink} strokeWidth={1.8} />
    </Pressable>
  )
}

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: 96,
    right: 20,
    width: 64,
    height: 64,
    borderRadius: 999,
    backgroundColor: theme.accent, // lime
    alignItems: 'center',
    justifyContent: 'center',
    // Elevation / shadow so it reads above content
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 6,
    zIndex: 20,
  },
  fabPressed: {
    opacity: 0.85,
  },
})
