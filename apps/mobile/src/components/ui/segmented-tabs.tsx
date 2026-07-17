// Source: MOBILE.dc.html lines 252–272
// plainRow: active bg theme.pill (white text, semibold) · idle white 1px theme.border (ink text, medium) · gap 12 · pill radius
// cream: inline-flex cream container (theme.cream bg, pad 8, pill radius) · active bg theme.pill · idle no bg · gap 10 · pill radius

import { View, Text, Pressable, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'

interface SegmentOption {
  value: string
  label: string
}

interface SegmentedTabsProps {
  options: SegmentOption[]
  value: string
  onChange: (value: string) => void
  variant?: 'cream' | 'plainRow'
}

export function SegmentedTabs({ options, value, onChange, variant = 'plainRow' }: SegmentedTabsProps) {
  const isCream = variant === 'cream'

  return (
    <View
      style={[styles.container, isCream ? styles.creamContainer : styles.plainContainer]}
      accessibilityRole="tablist"
    >
      {options.map((opt) => {
        const isActive = opt.value === value
        return (
          <Pressable
            key={opt.value}
            onPress={() => onChange(opt.value)}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            accessibilityLabel={opt.label}
            style={[
              styles.tab,
              isCream ? styles.creamTab : styles.plainTab,
              isActive && styles.activeTab,
              !isActive && !isCream && styles.idlePlainTab,
            ]}
          >
            <Text
              style={[
                styles.tabText,
                isActive ? styles.activeText : styles.idleText,
                isActive ? styles.semibold : styles.medium,
              ]}
            >
              {opt.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    // Full-width: stretch to the parent's width regardless of its alignItems.
    alignSelf: 'stretch',
  },
  plainContainer: {
    // plainRow: gap 12, no bg container
    gap: 12,
  },
  creamContainer: {
    // cream: cream bg, pad 8, pill radius, gap 10
    backgroundColor: theme.cream,
    borderRadius: theme.radius.pill,
    padding: 8,
    gap: 10,
  },
  tab: {
    // Each tab shares the row equally → tabs fill the full width, text centered.
    flex: 1,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  plainTab: {
    // Source line 254–256: pad 14×30 (horizontal now yields to flex:1 width)
    paddingVertical: 14,
    paddingHorizontal: 30,
  },
  creamTab: {
    // Source line 268–269: pad 13×28 (horizontal now yields to flex:1 width)
    paddingVertical: 13,
    paddingHorizontal: 28,
  },
  activeTab: {
    // Source line 254: bg #2B2B2B (theme.pill)
    backgroundColor: theme.pill,
  },
  idlePlainTab: {
    // Source line 255: bg #FFF · border 1px #EFEFE8 (theme.border)
    backgroundColor: theme.surface,
    borderWidth: 1,
    borderColor: theme.borderCard,
  },
  tabText: {
    fontSize: 15,
  },
  activeText: {
    // Source line 254: color #fff
    color: theme.surface,
  },
  idleText: {
    // Source line 255–256: color #1A1A1A (theme.ink)
    color: theme.ink,
  },
  semibold: {
    fontFamily: theme.font.semibold,
  },
  medium: {
    fontFamily: theme.font.medium,
  },
})
