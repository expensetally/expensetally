import { colors } from '@expense-tally/tokens'
import { Icon } from '@/components/ui/icon'
import type { IconName } from '@/components/ui/icon'

const VIEW_W = 900
const VIEW_H = 170

/** Map an array of y-values into SVG coords within the viewBox.
 *  Input values are treated as raw SVG y-coords (0 = top) in [0, VIEW_H].
 *  Guard: if the series is empty or has one point, return a flat line. */
function seriesPath(ys: number[], viewW = VIEW_W): string {
  if (ys.length === 0) return ''
  if (ys.length === 1) return `M0,${ys[0]} L${viewW},${ys[0]}`
  const step = viewW / (ys.length - 1)
  // Cubic bezier smooth: use 1/3 of step as control-point offset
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

/** Build the closed filled band between two series (upper drawn first, lower reversed). */
function bandPath(upper: number[], lower: number[], viewW = VIEW_W): string {
  if (upper.length === 0 || lower.length === 0) return ''
  const topPath = seriesPath(upper, viewW)
  // Close the band: go to end of lower, trace lower backwards
  const n = lower.length
  const step = viewW / Math.max(n - 1, 1)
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

/** Dot x/y positions for a series. */
function dotPositions(ys: number[], viewW = VIEW_W): Array<{ cx: number; cy: number }> {
  if (ys.length === 0) return []
  if (ys.length === 1) return [{ cx: 0, cy: ys[0] }]
  const step = viewW / (ys.length - 1)
  return ys.map((y, i) => ({ cx: i * step, cy: y }))
}

export interface AreaChartSeries {
  upper: number[]
  lower: number[]
}

interface AreaChartProps {
  value: string
  /** Card header title. When absent the header row is hidden entirely. */
  title?: string
  /** Icon shown in the circled header icon slot. Defaults to 'hand-coins'. */
  headerIcon?: IconName
  /** Optional action nodes rendered to the right of the title (e.g. two circular buttons). */
  headerActions?: React.ReactNode
  series: AreaChartSeries
  /** Label shown in the focus tooltip pill */
  focusLabel: string
  /** Weekday axis labels (7 items). Defaults to Sun–Sat. */
  weekdays?: string[]
  /** Index of the focused data point (default: mid-point of the series). */
  focusIndex?: number
}

const DEFAULT_WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export function AreaChart({
  value,
  title,
  headerIcon = 'hand-coins',
  headerActions,
  series,
  focusLabel,
  weekdays = DEFAULT_WEEKDAYS,
  focusIndex,
}: AreaChartProps) {
  const upper = series.upper
  const lower = series.lower

  // Guard: ensure we have points before computing paths
  const hasSeries = upper.length > 0 && lower.length > 0

  const band = hasSeries ? bandPath(upper, lower) : ''
  const upperLine = hasSeries ? seriesPath(upper) : ''
  const lowerLine = hasSeries ? seriesPath(lower) : ''

  const upperDots = hasSeries ? dotPositions(upper) : []
  const lowerDots = hasSeries ? dotPositions(lower) : []

  // Focus line: vertical at the focused point (default mid-point)
  const focIdx = focusIndex ?? Math.floor(upper.length / 2)
  const focStep = upper.length > 1 ? VIEW_W / (upper.length - 1) : 0
  const focX = hasSeries ? focStep * Math.min(focIdx, upper.length - 1) : VIEW_W / 2
  const focY = hasSeries ? upper[Math.min(focIdx, upper.length - 1)] : VIEW_H / 2

  return (
    <div style={{ background: colors.lime, borderRadius: 24, padding: '24px 26px 20px' }}>
      {/* Scoped hatch pattern for this chart */}
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <pattern id="areaHatchDark" patternUnits="userSpaceOnUse" width="7" height="7" patternTransform="rotate(45)">
            <line x1="0" y1="0" x2="0" y2="7" stroke={colors.black} strokeWidth="1.4" strokeOpacity=".45" />
          </pattern>
        </defs>
      </svg>

      {/* Header — only rendered when title is provided */}
      {title && (
        <div className="flex items-center gap-3 mb-3.5">
          <div className="w-11 h-11 rounded-full flex items-center justify-center flex-none border-[1.5px] border-black-a40">

            <Icon name={headerIcon} size={20} className="text-black" />
          </div>
          <span className="text-[18px] font-semibold flex-1">{title}</span>
          {headerActions}
        </div>
      )}

      <div className="text-[40px] font-semibold tracking-tight mb-1.5">{value}</div>

      <div style={{ position: 'relative' }}>
        <svg
          viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
          width="100%"
          height={170}
          style={{ display: 'block', overflow: 'visible' }}
        >
          {hasSeries && (
            <>
              {/* Hatch band between upper and lower */}
              <path d={band} fill="url(#areaHatchDark)" />

              {/* Upper line */}
              <path d={upperLine} fill="none" stroke={colors.black} strokeWidth={1.5} strokeOpacity=".55" />

              {/* Lower line */}
              <path d={lowerLine} fill="none" stroke={colors.black} strokeWidth={1.5} strokeOpacity=".55" />

              {/* Dot markers */}
              <g fill={colors.black}>
                {upperDots.map((d, i) => (
                  <circle key={`u${i}`} cx={d.cx} cy={d.cy} r={3} />
                ))}
                {lowerDots.map((d, i) => (
                  <circle key={`l${i}`} cx={d.cx} cy={d.cy} r={3} />
                ))}
              </g>

              {/* Focus vertical line */}
              <line
                x1={focX}
                y1={30}
                x2={focX}
                y2={focY}
                stroke={colors.black}
                strokeWidth={1.5}
              />
              {/* Focus dot (larger) */}
              <circle cx={focX} cy={focY} r={5} fill={colors.black} />
            </>
          )}
        </svg>

        {/* Tooltip pill — positioned above the focus point via CSS */}
        <span
          style={{
            position: 'absolute',
            left: '50%',
            top: 6,
            transform: 'translateX(-50%)',
            background: colors.white,
            boxShadow: `0 4px 12px ${colors.blackA14}`,
            fontSize: 13,
            fontWeight: 600,
            padding: '6px 12px',
            borderRadius: 100,
            whiteSpace: 'nowrap',
          }}
        >
          {focusLabel}
        </span>
      </div>

      {/* Weekday axis */}
      <div
        className="flex justify-between mt-2.5"
        style={{ fontSize: 14, color: colors.onCream3A, fontWeight: 500 }}
      >
        {weekdays.map((day) => (
          <span key={day}>{day}</span>
        ))}
      </div>
    </div>
  )
}
