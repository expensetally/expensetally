/**
 * SegmentedGauge — mobile (react-native-svg)
 *
 * Reproduces MOBILE.dc.html lines 502–551:
 *   - Cream (#F4F4EC) card
 *   - Three-wedge semicircle via computeGaugeVals():
 *       w1 = accent fill (default lime), w2 = white, w3 = vertical-hatch (estimate)
 *   - Percentage labels at midpoint of w1 and w2
 *   - Green positive pill over w3
 *   - Legend row (dot swatches: lime / white-bordered / hatch rectangle)
 *
 * Pattern id scoped per instance via useId().
 */

import React, { useId } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import Svg, {
  Path,
  Rect,
  Defs,
  Pattern,
  Line,
  Text as SvgText,
} from 'react-native-svg'
import { computeGaugeVals } from '@expense-tally/tokens'
import { theme } from '../../lib/theme'
import { Icon, type IconName } from '../ui/icon'

// ── Types ─────────────────────────────────────────────────────────────────────

export type SwatchKind = 'accent' | 'white' | 'hatch'

export interface GaugeLegendItem {
  label: string
  swatch: SwatchKind
}

export interface SegmentedGaugeProps {
  /** Override accent colour for w1 (default: lime) */
  accent?: string
  /** Fractions for the three wedges — must sum to ≤1 (default: [0.45, 0.25, 0.30]) */
  fractions?: [number, number, number]
  /** Labels shown inside w1 and w2 wedges */
  labels: { w1: string; w2: string; pill: string }
  /** Legend items below the gauge */
  legend: GaugeLegendItem[]
  title?: string
  /** Icon shown in the header circle when title is set (default: 'user') */
  icon?: IconName
}

// ── Component ─────────────────────────────────────────────────────────────────

export function SegmentedGauge({
  accent,
  fractions,
  labels,
  legend,
  title,
  icon = 'user',
}: SegmentedGaugeProps) {
  const uid = useId().replace(/:/g, '')
  const patternId = `gaugeHatchVert_${uid}`

  const fill1 = accent ?? theme.accent

  // Guard: if fractions are provided, clamp each to [0,1] and ensure sum ≤ 1
  let safeFractions: [number, number, number] | undefined
  if (fractions) {
    const f = fractions.map((x) => Math.min(1, Math.max(0, x))) as [number, number, number]
    const sum = f.reduce((a, b) => a + b, 0)
    if (sum > 1) {
      const scale = 1 / sum
      safeFractions = [f[0] * scale, f[1] * scale, f[2] * scale]
    } else {
      safeFractions = f
    }
  }

  const v = computeGaugeVals({ fractions: safeFractions })

  return (
    <View style={styles.card}>
      {title && (
        <View style={styles.titleRow}>
          <View style={styles.titleIcon}>
            <Icon name={icon} size={19} color={theme.ink} />
          </View>
          <Text style={styles.title}>{title}</Text>
        </View>
      )}

      {/* Gauge SVG */}
      <Svg viewBox="0 0 260 150" width="100%" height={140}>
        <Defs>
          {/* Vertical hatch for estimate wedge (w3) */}
          <Pattern
            id={patternId}
            patternUnits="userSpaceOnUse"
            width={5}
            height={6}
          >
            <Line
              x1="1" y1="0" x2="1" y2="6"
              stroke={theme.hatchGrey}
              strokeWidth={1.1}
            />
          </Pattern>
        </Defs>

        {/* Wedge 1 — accent fill */}
        <Path d={v.w1} fill={fill1} />

        {/* Wedge 2 — white */}
        <Path d={v.w2} fill={theme.surface} />

        {/* Wedge 3 — vertical hatch with light hairline stroke */}
        <Path
          d={v.w3}
          fill={`url(#${patternId})`}
          stroke={theme.hairline}
          strokeWidth={1}
        />

        {/* Label inside w1 */}
        <SvgText
          x={v.lx1}
          y={v.ly1}
          textAnchor="middle"
          fontFamily={theme.font.semibold}
          fontSize={18}
          fontWeight="600"
          fill={theme.ink}
        >
          {labels.w1}
        </SvgText>

        {/* Label inside w2 */}
        <SvgText
          x={v.lx2}
          y={v.ly2}
          textAnchor="middle"
          fontFamily={theme.font.semibold}
          fontSize={18}
          fontWeight="600"
          fill={theme.ink}
        >
          {labels.w2}
        </SvgText>

        {/* Positive pill rect over w3 */}
        <Rect
          x={v.prx}
          y={v.pry}
          width={46}
          height={26}
          rx={13}
          fill={theme.positive}
        />
        {/* Pill label */}
        <SvgText
          x={v.ptx}
          y={v.pty}
          textAnchor="middle"
          fontFamily={theme.font.semibold}
          fontSize={13}
          fontWeight="600"
          fill={theme.surface}
        >
          {labels.pill}
        </SvgText>
      </Svg>

      {/* Legend */}
      <View style={styles.legend}>
        {legend.map((item) => (
          <View key={item.label} style={styles.legendItem}>
            <SwatchView kind={item.swatch} />
            <Text style={styles.legendLabel}>{item.label}</Text>
          </View>
        ))}
      </View>
    </View>
  )
}

// ── Swatch ────────────────────────────────────────────────────────────────────

function SwatchView({ kind }: { kind: SwatchKind }) {
  const patId = `${useId().replace(/:/g, '')}-legendHatch`
  if (kind === 'accent') {
    return <View style={[styles.swatchCircle, { backgroundColor: theme.accent }]} />
  }
  if (kind === 'white') {
    return (
      <View
        style={[
          styles.swatchCircle,
          { backgroundColor: theme.surface, borderWidth: 1, borderColor: theme.gaugeSwatchBorder },
        ]}
      />
    )
  }
  // hatch swatch — use a small striped rectangle approximated with grey bg
  return (
    <View style={styles.swatchHatch}>
      <Svg width={14} height={11}>
        <Defs>
          <Pattern
            id={patId}
            patternUnits="userSpaceOnUse"
            width={4}
            height={11}
          >
            <Line
              x1="1" y1="0" x2="1" y2="11"
              stroke={theme.hatchGrey}
              strokeWidth={1}
            />
          </Pattern>
        </Defs>
        <Rect x={0} y={0} width={14} height={11} rx={2} fill={`url(#${patId})`} />
      </Svg>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

// The legend hatch pattern id is scoped per SwatchView via useId.

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.cream,
    borderRadius: 24,
    paddingTop: 24,
    paddingHorizontal: 26,
    paddingBottom: 22,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 16,
  },
  titleIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1.5,
    borderColor: theme.gaugeBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontFamily: theme.font.semibold,
    fontSize: 17,
    fontWeight: '600',
    color: theme.ink,
  },
  legend: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 14,
    marginTop: 12,
  },
  legendItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  legendLabel: {
    fontFamily: theme.font.medium,
    fontSize: 12,
    color: theme.ink,
  },
  swatchCircle: {
    width: 11,
    height: 11,
    borderRadius: 6,
  },
  swatchHatch: {
    width: 14,
    height: 11,
    borderRadius: 2,
    overflow: 'hidden',
  },
})
