/**
 * BottomNav — 5 overlapping 56px circles (Design System lines 425–434).
 */

import { View, Pressable, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import { Icon } from './ui/icon'
import type { IconName } from './ui/icon'
import { NAV_ITEMS, type NavKey } from './nav-config'

interface BottomNavProps {
  active: NavKey
}

// ── Component ──────────────────────────────────────────────────────────────────
export function BottomNav({ active }: BottomNavProps) {
  const router = useRouter()

  return (
    <View style={styles.bar}>
      {NAV_ITEMS.map((item, index) => {
        const isActive = item.key === active
        // zIndex: first item = 5, last = 1 (active always on top via separate logic).
        const baseZ = NAV_ITEMS.length - index
        const itemZ = isActive ? NAV_ITEMS.length + 1 : baseZ

        return (
          <Pressable
            key={item.key}
            onPress={() => router.replace(item.route as Parameters<typeof router.replace>[0])}
            style={[
              styles.circle,
              isActive ? styles.circleActive : styles.circleIdle,
              index > 0 && styles.overlap,
              { zIndex: itemZ },
            ]}
            accessibilityRole="button"
            accessibilityLabel={item.label}
            accessibilityState={{ selected: isActive }}
          >
            <Icon
              name={item.icon as IconName}
              size={22}
              color={isActive ? theme.surface : theme.ink}
              strokeWidth={1.7}
            />
          </Pressable>
        )
      })}
    </View>
  )
}

// ── Styles ─────────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  bar: {
    position: 'absolute',
    bottom: 32,
    left: 0,
    right: 0,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    // No gap — overlap is handled by marginLeft: -12 on each circle after the first.
  },
  circle: {
    width: 56,
    height: 56,
    borderRadius: 999,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleActive: {
    // Source: "active #1A1A1A" — solid ink circle, white icon
    backgroundColor: theme.ink,
  },
  circleIdle: {
    // Source: idle #FFF — white circle, ink icon; NO border (source lines 428–431 show none)
    backgroundColor: theme.surface,
    // Subtle left-side shadow to read the overlap edge (source: box-shadow -4px 0 10px rgba(0,0,0,.03))
    shadowColor: theme.ink,
    shadowOffset: { width: -4, height: 0 },
    shadowOpacity: 0.03,
    shadowRadius: 10,
    elevation: 1,
  },
  overlap: {
    // Source: "overlap −12" — each item after the first tucks −12px behind its left neighbour.
    marginLeft: -12,
  },
})
