/**
 * CategoryBars — mobile (React Native, no SVG needed)
 *
 * Reproduces labeled progress bars as seen in the web version
 * (apps/web/src/components/charts/category-bars.tsx).
 *
 * The bars themselves are plain View elements (no SVG), matching
 * the web implementation which uses div widths.
 *
 * variant:
 *   'powder' — powder-blue card wrapper (#C5E9F0)
 *   'plain'  — no card wrapper (renders bar list directly)
 */

import React from 'react'
import { View, Text, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface CategoryBarItem {
  label: string
  /** 0–100 */
  pct: number
}

export interface CategoryBarsProps {
  items: CategoryBarItem[]
  /** 'powder' = powder-blue card; 'plain' = no card wrapper */
  variant?: 'powder' | 'plain'
}

// ── Sub-components ────────────────────────────────────────────────────────────

function BarList({ items }: { items: CategoryBarItem[] }) {
  return (
    <View style={styles.list}>
      {items.map((item) => {
        // Guard: clamp pct to [0, 100]
        const pct = Math.min(100, Math.max(0, item.pct))
        return (
          <View key={item.label} style={styles.row}>
            <View style={styles.labelRow}>
              <Text style={styles.barLabel}>{item.label}</Text>
              <Text style={styles.barLabel}>{pct}%</Text>
            </View>
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${pct}%` }]} />
            </View>
          </View>
        )
      })}
    </View>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

export function CategoryBars({ items, variant = 'plain' }: CategoryBarsProps) {
  if (variant === 'powder') {
    return (
      <View style={styles.powderCard}>
        <BarList items={items} />
      </View>
    )
  }
  return <BarList items={items} />
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  powderCard: {
    backgroundColor: theme.powderBlue,
    borderRadius: 24,
    paddingVertical: 22,
    paddingHorizontal: 24,
  },
  list: {
    gap: 14,
  },
  row: {
    // Each item: label row + bar track
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  barLabel: {
    fontFamily: theme.font.semibold,
    fontSize: 14,
    color: theme.ink,
  },
  track: {
    height: 8,
    borderRadius: 100,
    backgroundColor: theme.blackA08,
    overflow: 'hidden',
  },
  fill: {
    height: '100%',
    borderRadius: 100,
    backgroundColor: theme.ink,
  },
})
