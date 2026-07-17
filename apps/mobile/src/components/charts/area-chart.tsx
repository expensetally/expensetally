/**
 * AreaChart — mobile (react-native-svg)
 *
 * Reproduces MOBILE.dc.html lines 450–474:
 *   - Lime card (#E7FE55)
 *   - Dark-hatch filled band between two smoothed bezier lines
 *   - Dot markers on both lines
 *   - Vertical focus line + larger dot at focusIndex
 *   - White tooltip pill (RN View/Text, positioned above chart)
 *   - Weekday axis (7 labels)
 *
 * Pattern id is scoped with a stable prefix to avoid SVG id collisions
 * when multiple instances render on the same screen.
 */

import React, { useId } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import Svg, {
  Path,
  Line,
  Circle,
  Defs,
  Pattern,
  G,
} from 'react-native-svg'
import { theme } from '../../lib/theme'
import { Icon, type IconName } from '../ui/icon'
import { AmountText } from '../ui/amount-text'

// ── SVG viewport ──────────────────────────────────────────────────────────────
const VW = 500
const VH = 150

// ── Path helpers (NaN-guarded) ────────────────────────────────────────────────

/** Smooth cubic-bezier line through ys[]. Guard: <2 pts → flat line. */
function seriesPath(ys: number[], vw = VW): string {
  if (ys.length === 0) return ''
  if (ys.length === 1) return `M0,${ys[0]} L${vw},${ys[0]}`
  const step = vw / (ys.length - 1)
  const cp = step / 3
  let d = `M0,${ys[0]}`
  for (let i = 1; i < ys.length; i++) {
    const x0 = (i - 1) * step
    const x1 = i * step
    const y0 = ys[i - 1]
    const y1 = ys[i]
    d += ` C${(x0 + cp).toFixed(1)},${y0} ${(x1 - cp).toFixed(1)},${y1} ${x1.toFixed(1)},${y1}`
  }
  return d
}

/** Closed band between upper (top) and lower (bottom) series. */
function bandPath(upper: number[], lower: number[], vw = VW): string {
  if (upper.length === 0 || lower.length === 0) return ''
  const topPath = seriesPath(upper, vw)
  const n = lower.length
  const step = vw / Math.max(n - 1, 1)
  const cp = step / 3
  let close = ` L${((n - 1) * step).toFixed(1)},${lower[n - 1]}`
  for (let i = n - 2; i >= 0; i--) {
    const x0 = (i + 1) * step
    const x1 = i * step
    const y0 = lower[i + 1]
    const y1 = lower[i]
    close += ` C${(x0 - cp).toFixed(1)},${y0} ${(x1 + cp).toFixed(1)},${y1} ${x1.toFixed(1)},${y1}`
  }
  close += ' Z'
  return topPath + close
}

/** Dot positions for each point in a series. */
function dotPositions(ys: number[], vw = VW): { cx: number; cy: number }[] {
  if (ys.length === 0) return []
  if (ys.length === 1) return [{ cx: 0, cy: ys[0] }]
  const step = vw / (ys.length - 1)
  return ys.map((y, i) => ({ cx: i * step, cy: y }))
}

// ── Types ─────────────────────────────────────────────────────────────────────

export interface AreaChartSeries {
  upper: number[]
  lower: number[]
}

export interface AreaChartProps {
  value: string
  title?: string
  /** Leading header icon (source: hand-coins in a bordered circle). */
  icon?: IconName
  series: AreaChartSeries
  /** Label shown in the white tooltip pill */
  focusLabel: string
  /** Which data-point index is focused (default: mid-point) */
  focusIndex?: number
  /** 7-item weekday axis labels (default: Sun–Sat) */
  weekdays?: string[]
}

const DEFAULT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

// ── Component ─────────────────────────────────────────────────────────────────

export function AreaChart({
  value,
  title,
  icon = 'hand-coins',
  series,
  focusLabel,
  focusIndex,
  weekdays = DEFAULT_WEEKDAYS,
}: AreaChartProps) {
  // Scoped pattern id — useId gives a stable per-instance string
  const uid = useId().replace(/:/g, '')
  const patternId = `areaHatch_${uid}`

  const upper = series.upper
  const lower = series.lower
  const hasSeries = upper.length > 0 && lower.length > 0

  const band = hasSeries ? bandPath(upper, lower) : ''
  const upperLine = hasSeries ? seriesPath(upper) : ''
  const lowerLine = hasSeries ? seriesPath(lower) : ''
  const upperDots = hasSeries ? dotPositions(upper) : []
  const lowerDots = hasSeries ? dotPositions(lower) : []

  // Focus
  const focIdx = focusIndex ?? Math.floor(upper.length / 2)
  const focStep = upper.length > 1 ? VW / (upper.length - 1) : 0
  const safeIdx = hasSeries ? Math.min(focIdx, upper.length - 1) : 0
  const focX = hasSeries ? focStep * safeIdx : VW / 2
  const focY = hasSeries ? upper[safeIdx] : VH / 2

  return (
    <View style={styles.card}>
      {/* Header — bordered icon circle · title · calendar · arrow-up-right (source lines 453–458) */}
      <View style={styles.header}>
        <View style={styles.headerIcon}>
          <Icon name={icon} size={20} color={theme.ink} />
        </View>
        {title && <Text style={styles.headerTitle}>{title}</Text>}
        <View style={styles.headerBtn}>
          <Icon name="calendar" size={19} color={theme.ink} />
        </View>
        <View style={[styles.headerBtn, styles.headerBtnAlt]}>
          <Icon name="arrow-up-right" size={19} color={theme.ink} />
        </View>
      </View>
      <AmountText style={styles.value}>{value}</AmountText>

      {/* SVG chart area */}
      <View style={styles.chartWrap}>
        <Svg
          viewBox={`0 0 ${VW} ${VH}`}
          width="100%"
          height={150}
        >
          <Defs>
            {/* 45° dark hatch — scoped id */}
            <Pattern
              id={patternId}
              patternUnits="userSpaceOnUse"
              width={7}
              height={7}
              patternTransform="rotate(45)"
            >
              <Line
                x1="0" y1="0" x2="0" y2="7"
                stroke={theme.ink}
                strokeWidth={1.4}
                strokeOpacity={0.45}
              />
            </Pattern>
          </Defs>

          {hasSeries && (
            <>
              {/* Hatch band */}
              <Path d={band} fill={`url(#${patternId})`} />

              {/* Lines */}
              <Path
                d={upperLine}
                fill="none"
                stroke={theme.ink}
                strokeWidth={1.5}
                strokeOpacity={0.55}
              />
              <Path
                d={lowerLine}
                fill="none"
                stroke={theme.ink}
                strokeWidth={1.5}
                strokeOpacity={0.55}
              />

              {/* Dots */}
              <G fill={theme.ink}>
                {upperDots.map((d, i) => (
                  <Circle key={`u${i}`} cx={d.cx} cy={d.cy} r={2.5} />
                ))}
                {lowerDots.map((d, i) => (
                  <Circle key={`l${i}`} cx={d.cx} cy={d.cy} r={2.5} />
                ))}
              </G>

              {/* Focus vertical line */}
              <Line
                x1={focX} y1={30}
                x2={focX} y2={focY}
                stroke={theme.ink}
                strokeWidth={1.5}
              />
              {/* Focus dot (larger) */}
              <Circle cx={focX} cy={focY} r={4.5} fill={theme.ink} />
            </>
          )}
        </Svg>

        {/* Tooltip pill — overlaid RN View centred horizontally */}
        <View style={styles.pillWrap} pointerEvents="none">
          <View style={styles.pill}>
            <AmountText style={styles.pillText}>{focusLabel}</AmountText>
          </View>
        </View>
      </View>

      {/* Weekday axis */}
      <View style={styles.axis}>
        {weekdays.map((day) => (
          <Text key={day} style={styles.axisLabel}>{day}</Text>
        ))}
      </View>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.accent,          // #E7FE55 lime
    borderRadius: 28,
    paddingTop: 22,
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 18,
  },
  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: theme.blackA50, // source line 454: 1.5px rgba(0,0,0,.5)
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    fontFamily: theme.font.semibold,
    fontSize: 18,
    color: theme.ink,
  },
  headerBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.blackA06, // calendar (source: rgba(0,0,0,.06))
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnAlt: {
    backgroundColor: theme.offWhite, // arrow-up-right (source: #FBFBF0)
  },
  value: {
    fontFamily: theme.font.semibold,
    fontSize: 42,
    color: theme.ink,
    letterSpacing: -0.84,
    marginBottom: 6,
  },
  chartWrap: {
    position: 'relative',
  },
  pillWrap: {
    position: 'absolute',
    top: 8,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  pill: {
    backgroundColor: theme.surface,        // white
    borderRadius: 100,
    paddingVertical: 6,
    paddingHorizontal: 12,
    // RN elevation / shadow
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 4,
  },
  pillText: {
    fontFamily: theme.font.semibold,
    fontSize: 13,
    color: theme.ink,
  },
  axis: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 10,
  },
  axisLabel: {
    fontFamily: theme.font.medium,
    fontSize: 14,
    color: theme.onCream3A,
  },
})
