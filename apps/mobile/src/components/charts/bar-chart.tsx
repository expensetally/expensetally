/**
 * BarChart — mobile (react-native-svg)
 *
 * Reproduces MOBILE.dc.html lines 476–499:
 *   - Lime card (#E7FE55)
 *   - Columns align to bottom; each bar is olive-hatch, radius 18, stroke #BFCF55
 *   - active bar: solid ink (#1A1A1A), vertical label, 85%-pill + downward caret,
 *     hollow ring knob below pill
 *   - Optional badge pill (green positive / red alert / ink) below bar
 *
 * Each bar uses its own <Pattern> scoped with uid + index so ids never collide.
 */

import React, { useId } from 'react'
import { View, Text, StyleSheet } from 'react-native'
import Svg, { Rect, Defs, Pattern, Line } from 'react-native-svg'
import { theme } from '../../lib/theme'
import { Icon, type IconName } from '../ui/icon'

// ── Types ─────────────────────────────────────────────────────────────────────

export type BadgeTone = 'positive' | 'alert' | 'ink'

export interface BarItem {
  /** 0–100 percentage height */
  pct: number
  /** Badge label (e.g. "+6%") — vertically centered in its bar */
  badge?: string
  badgeTone?: BadgeTone
  /** If true: solid ink bar with vertical label + 85% pill + tail + solid ring knob */
  active?: boolean
  /** Vertical text inside active bar */
  label?: string
}

export interface BarChartProps {
  title?: string
  /** Leading header icon (source: hand-coins in a bordered circle). */
  icon?: IconName
  bars: BarItem[]
}

// ── Constants ─────────────────────────────────────────────────────────────────

const CHART_H = 230   // total column height (px)
const BAR_W = 40      // bar width
const PILL_H = 26     // active bar pill height
const PILL_W = 46     // active bar pill width
const KNOB_SIZE = 18  // ring knob diameter (white border, black center)
const KNOB_BORDER = 4 // knob border width
const BADGE_H = 16    // approx badge height, used to vertically center it in a bar

// Badge tone → background color
const badgeBg: Record<BadgeTone, string> = {
  positive: theme.positive,
  alert: theme.error,
  ink: theme.ink,
}

// ── Bar column ────────────────────────────────────────────────────────────────

interface BarColumnProps {
  item: BarItem
  patternId: string
}

function BarColumn({ item, patternId }: BarColumnProps) {
  const pct = Math.min(100, Math.max(0, item.pct))
  const barH = (pct / 100) * CHART_H

  if (item.active) {
    // Active bar: solid ink bar with a single connected pill → caret → ring marker.
    // The marker is anchored by its BOTTOM edge (the ring's bottom) so the ring's
    // CENTER lands exactly on the bar's top edge — top half pokes into the lime,
    // bottom half rests on the black bar. The pill + caret stack directly above
    // the ring in normal flow, so the tail touches the ring with zero gap.
    return (
      <View style={styles.col}>
        <View style={[styles.marker, { bottom: barH - KNOB_SIZE / 2 }]}>
          <View style={styles.activePill}>
            <Text style={styles.activePillText}>{item.badge ?? `${pct}%`}</Text>
          </View>
          <View style={styles.caret} />
          <View style={styles.knob} />
        </View>

        {/* Solid ink bar — vertical label bottom-aligned in the bar */}
        <View style={[styles.activeBar, { height: barH }]}>
          {item.label && (
            <View style={styles.activeBarLabelBox}>
              <Text style={styles.activeBarLabel}>{item.label}</Text>
            </View>
          )}
        </View>
      </View>
    )
  }

  // Normal bar: olive-hatch SVG rect
  return (
    <View style={styles.col}>
      {/* Floating badge — vertically centered in the middle of this bar */}
      {item.badge && (
        <View style={[
          styles.badge,
          {
            backgroundColor: badgeBg[item.badgeTone ?? 'positive'],
            bottom: Math.max(6, barH / 2 - BADGE_H / 2),
          },
        ]}>
          <Text style={styles.badgeText}>{item.badge}</Text>
        </View>
      )}

      {/* Olive-hatch bar via react-native-svg */}
      <Svg
        width={BAR_W}
        height={barH || 1}
        viewBox={`0 0 ${BAR_W} ${barH || 1}`}
      >
        <Defs>
          <Pattern
            id={patternId}
            patternUnits="userSpaceOnUse"
            width={9}
            height={9}
            patternTransform="rotate(45)"
          >
            <Line
              x1="0" y1="0" x2="0" y2="9"
              stroke={theme.chartOlive}
              strokeWidth={2}
            />
          </Pattern>
        </Defs>
        <Rect
          x={1}
          y={1}
          width={BAR_W - 2}
          height={(barH || 1) - 2}
          rx={18}
          fill={`url(#${patternId})`}
          stroke={theme.barStroke}
          strokeWidth={1}
        />
      </Svg>
    </View>
  )
}

// ── Component ─────────────────────────────────────────────────────────────────

export function BarChart({ title, icon = 'hand-coins', bars }: BarChartProps) {
  const uid = useId().replace(/:/g, '')

  return (
    <View style={styles.card}>
      {/* Header — bordered icon circle · title · calendar · arrow-up-right (source lines 479–484) */}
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

      <View style={[styles.chartRow, { height: CHART_H }]}>
        {bars.map((bar, i) => (
          <BarColumn
            key={i}
            item={bar}
            patternId={`barHatch_${uid}_${i}`}
          />
        ))}
      </View>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.accent,
    borderRadius: 30,
    paddingTop: 22,
    paddingHorizontal: 22,
    paddingBottom: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 22,
  },
  headerIcon: {
    width: 46,
    height: 46,
    borderRadius: 23,
    borderWidth: 1.5,
    borderColor: theme.blackA28, // source: 1.5px rgba(0,0,0,.28)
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
    backgroundColor: theme.blackA06, // calendar button (source: rgba(0,0,0,.06))
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerBtnAlt: {
    backgroundColor: theme.offWhite, // arrow-up-right button (source: #FBFBF0)
  },
  chartRow: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: 8,
  },
  col: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    position: 'relative',
  },
  badge: {
    position: 'absolute',
    // `bottom` is set per-bar inline (source floats each badge at its own height).
    borderRadius: 100,
    paddingVertical: 2.5,
    paddingHorizontal: 6,
    zIndex: 2,
  },
  badgeText: {
    fontFamily: theme.font.semibold,
    fontSize: 9,
    color: theme.surface,
  },
  // Active bar — connected pill → caret → ring marker, anchored by its bottom
  // (see BarColumn) so the ring center lands on the bar's top edge.
  marker: {
    position: 'absolute',
    alignItems: 'center',
    zIndex: 4,
  },
  activePill: {
    backgroundColor: theme.ink,
    borderRadius: 100,
    width: PILL_W,
    height: PILL_H,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activePillText: {
    fontFamily: theme.font.semibold,
    fontSize: 12,
    color: theme.surface,
  },
  caret: {
    width: 0,
    height: 0,
    borderLeftWidth: 6,
    borderRightWidth: 6,
    borderTopWidth: 7,
    borderLeftColor: 'transparent',
    borderRightColor: 'transparent',
    borderTopColor: theme.ink,
  },
  knob: {
    // Ring: solid black center + 4px white border. Sits in normal flow directly
    // below the caret (no gap); the marker's bottom anchoring seats it on the
    // bar's top edge (source line 492).
    width: KNOB_SIZE,
    height: KNOB_SIZE,
    borderRadius: KNOB_SIZE / 2,
    backgroundColor: theme.ink,
    borderWidth: KNOB_BORDER,
    borderColor: theme.surface,
  },
  activeBar: {
    width: BAR_W + 2,        // slightly wider per source (42px)
    backgroundColor: theme.ink,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'flex-end', // bottom-align the label (source line 493)
    paddingBottom: 18,
    overflow: 'visible',        // don't clip the rotated label's layout box
  },
  // Box sized to the rotated text's VISUAL footprint (narrow × tall) so
  // justifyContent:flex-end seats the vertical label cleanly at the bottom.
  activeBarLabelBox: {
    width: 22,
    height: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  activeBarLabel: {
    fontFamily: theme.font.semibold,
    fontSize: 13,
    color: theme.surface,
    // Vertical text: rotate 90° to read bottom-to-top. Width is set wide (and
    // centered) so "Grocery" lays out on one line and is never truncated by the
    // narrow bar; the rotate keeps it inside the bar visually.
    transform: [{ rotate: '-90deg' }],
    width: 80,
    textAlign: 'center',
  },
})
