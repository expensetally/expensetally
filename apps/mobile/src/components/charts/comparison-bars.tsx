/**
 * ComparisonBars — mobile (React Native + react-native-svg for hatch)
 *
 * Reproduces MOBILE.dc.html lines 554–567 "COMPARISON · Reduce Spending":
 *   - Left bar: solid powder-blue (#C5E9F0), full height, shows beforePct% label at top
 *   - Right bar: split — hatch top (the excess, 100-afterPct%) + lime bottom (afterPct%)
 *   - Numeric stat call-out to the right (statValue + statCaption)
 *
 * The hatch top section uses react-native-svg Pattern (45° diagonal grey hatch)
 * scoped per instance to avoid pattern id collisions.
 *
 * No baked sample data. NaN-guarded via clamp.
 */

import React, { useId } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import Svg, { Rect, Defs, Pattern, Line } from 'react-native-svg'
import { theme } from '../../lib/theme'
import { Icon, type IconName } from '../ui/icon'

// ── Types ─────────────────────────────────────────────────────────────────────

export interface ComparisonBarsProps {
  beforeLabel?: string
  /** Percentage (0–100) for the before bar */
  beforePct: number
  afterLabel?: string
  /** Percentage (0–100) for the lime (good) portion of the after bar */
  afterPct: number
  /** Headline stat (e.g. "30%") */
  statValue: string
  /** Caption under the stat */
  statCaption: string
  /** Bar height in logical px (default 152) */
  barHeight?: number
  /** Card header title (default "Reduce Spending") */
  title?: string
  /** Card header icon (default 'piggy-bank') */
  icon?: IconName
}

// ── Component ─────────────────────────────────────────────────────────────────

export function ComparisonBars({
  beforeLabel = 'Before',
  beforePct,
  afterLabel = 'After',
  afterPct,
  statValue,
  statCaption,
  barHeight = 152,
  title = 'Reduce Spending',
  icon = 'piggy-bank',
}: ComparisonBarsProps) {
  const uid = useId().replace(/:/g, '')
  const patternId = `compHatch_${uid}`

  // Clamp inputs
  const bPct = Math.min(100, Math.max(0, beforePct))
  const aPct = Math.min(100, Math.max(0, afterPct))
  const hatchPct = 100 - aPct   // the portion above the lime section

  // Heights in pixels for the SVG hatch rect
  const hatchH = Math.round((hatchPct / 100) * barHeight)
  const limeH = barHeight - hatchH

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.cardHeader}>
        <View style={styles.cardHeaderIcon}>
          <Icon name={icon} size={20} color={theme.ink} />
        </View>
        <Text style={styles.cardTitle}>{title}</Text>
      </View>

      {/* Two bars side by side */}
      <View style={styles.container}>
      <View style={styles.barsRow}>

        {/* Before bar — solid powder-blue */}
        <View style={styles.barCol}>
          <View style={[styles.beforeBar, { height: barHeight }]}>
            <Text style={styles.barTopLabel}>{bPct}%</Text>
          </View>
          <Text style={styles.barFooterLabel}>{beforeLabel}</Text>
        </View>

        {/* After bar — hatch top + lime bottom */}
        <View style={styles.barCol}>
          <View style={[styles.afterBarWrap, { height: barHeight }]}>
            {/* Hatch top (react-native-svg) */}
            {hatchH > 0 && (
              <Svg
                width={66}
                height={hatchH}
                style={styles.hatchSvg}
              >
                <Defs>
                  <Pattern
                    id={patternId}
                    patternUnits="userSpaceOnUse"
                    width={6}
                    height={6}
                    patternTransform="rotate(45)"
                  >
                    <Line
                      x1="0" y1="0" x2="0" y2="6"
                      stroke={theme.hatchGreyLight}
                      strokeWidth={2}
                    />
                  </Pattern>
                </Defs>
                <Rect
                  x={0}
                  y={0}
                  width={66}
                  height={hatchH}
                  rx={0}
                  // Square corners; rounding is handled by the afterBarWrap borderRadius
                  fill={`url(#${patternId})`}
                  stroke={theme.comparisonHatchBorder}
                  strokeWidth={1}
                />
              </Svg>
            )}

            {/* Lime bottom */}
            {limeH > 0 && (
              <View style={[styles.limeSection, { height: limeH }]}>
                <Text style={styles.barTopLabel}>{aPct}%</Text>
              </View>
            )}
          </View>
          <Text style={styles.barFooterLabel}>{afterLabel}</Text>
        </View>
      </View>

        {/* Stat call-out */}
        <View style={styles.statBox}>
          <Text style={styles.statValue}>{statValue}</Text>
          <Text style={styles.statCaption}>{statCaption}</Text>
        </View>
      </View>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.cream,
    borderRadius: 24,
    paddingTop: 26,
    paddingHorizontal: 30,
    paddingBottom: 24,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 24,
  },
  cardHeaderIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: theme.gaugeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 18,
    fontWeight: '600',
    color: theme.ink,
  },
  container: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 24,
  },
  barsRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 16,
  },
  barCol: {
    alignItems: 'center',
  },
  // Before bar
  beforeBar: {
    width: 66,
    backgroundColor: theme.powderBlue,
    borderRadius: 16,
    alignItems: 'center',
    paddingTop: 16,
  },
  // After bar wrapper (stacks hatch + lime vertically)
  afterBarWrap: {
    width: 66,
    borderRadius: 16,
    overflow: 'hidden',
    flexDirection: 'column',
  },
  hatchSvg: {
    // no extra margin; SVG sits flush at top
  },
  limeSection: {
    backgroundColor: theme.accent,
    alignItems: 'center',
    paddingTop: 12,
  },
  barTopLabel: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
  },
  barFooterLabel: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.mutedDecorative,
    marginTop: 10,
  },
  // Stat call-out
  statBox: {
    paddingBottom: 34,
  },
  statValue: {
    fontFamily: theme.font.semibold,
    fontSize: 32,
    color: theme.ink,
  },
  statCaption: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.mutedDecorative,
    maxWidth: 96,
    lineHeight: 18.9,
  },
})
