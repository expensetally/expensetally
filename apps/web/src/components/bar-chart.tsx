/**
 * Pure SVG bar chart. No external chart libraries.
 *
 * Design: lime bars, baseline axis, a few horizontal gridlines, rotated labels.
 * Accessibility: each bar gets an aria-label with its value.
 */

export interface BarChartBar {
  label: string
  valueMinor: bigint
}

interface BarChartProps {
  bars: BarChartBar[]
  /** ISO-4217 currency code — used to describe values in aria-labels */
  currency: string
  /** Optional: chart title for aria */
  title?: string
}

const SVG_W = 520
const SVG_H = 200
const PAD_LEFT = 48
const PAD_RIGHT = 12
const PAD_TOP = 12
const PAD_BOTTOM = 44 // room for rotated labels

const CHART_W = SVG_W - PAD_LEFT - PAD_RIGHT
const CHART_H = SVG_H - PAD_TOP - PAD_BOTTOM

const GRIDLINE_COUNT = 4

export function BarChart({ bars, currency, title }: BarChartProps) {
  const hasData = bars.length > 0 && bars.some((b) => b.valueMinor > 0n)

  if (!hasData) {
    return (
      <div
        className="flex items-center justify-center rounded-2xl bg-[var(--et-surface)] text-sm text-[var(--et-muted)]"
        style={{ height: SVG_H }}
        aria-label={title ?? 'Spending over time: no data'}
      >
        No data for this period
      </div>
    )
  }

  const maxVal = bars.reduce(
    (m, b) => (b.valueMinor > m ? b.valueMinor : m),
    0n
  )

  // Scale: bar height in px = (valueMinor / maxVal) * CHART_H
  function barHeight(v: bigint): number {
    if (maxVal === 0n) return 0
    return Math.round((Number(v) / Number(maxVal)) * CHART_H)
  }

  const barW = Math.max(4, Math.floor(CHART_W / bars.length) - 4)
  const step = CHART_W / bars.length

  // Gridlines
  const gridLines = Array.from({ length: GRIDLINE_COUNT }, (_, i) => {
    const y = PAD_TOP + (CHART_H / GRIDLINE_COUNT) * i
    const val = Math.round(
      (Number(maxVal) * (GRIDLINE_COUNT - i)) / GRIDLINE_COUNT
    )
    return { y, val }
  })

  // Format a raw minor integer as a compact label (e.g. 150000 → "1,500")
  function formatCompact(minor: number, cur: string): string {
    try {
      const digits = ['JPY', 'KRW', 'VND', 'CLP'].includes(cur) ? 0 : 2
      const major = minor / Math.pow(10, digits)
      return new Intl.NumberFormat('en-US', {
        style: 'currency',
        currency: cur,
        notation: 'compact',
        maximumFractionDigits: 0,
      }).format(major)
    } catch {
      return String(minor)
    }
  }

  const ariaLabel =
    title ??
    `Bar chart: spending over time. ${bars.map((b) => `${b.label}: ${formatCompact(Number(b.valueMinor), currency)}`).join(', ')}.`

  return (
    <svg
      width="100%"
      viewBox={`0 0 ${SVG_W} ${SVG_H}`}
      role="img"
      aria-label={ariaLabel}
      className="overflow-visible"
    >
      {title && <title>{title}</title>}

      {/* Gridlines */}
      {gridLines.map(({ y, val }, i) => (
        <g key={i}>
          <line
            x1={PAD_LEFT}
            y1={y}
            x2={SVG_W - PAD_RIGHT}
            y2={y}
            stroke="var(--et-bg)"
            strokeWidth={1}
          />
          <text
            x={PAD_LEFT - 4}
            y={y}
            textAnchor="end"
            dominantBaseline="middle"
            fontSize={9}
            fill="var(--et-muted)"
          >
            {formatCompact(val, currency)}
          </text>
        </g>
      ))}

      {/* Baseline */}
      <line
        x1={PAD_LEFT}
        y1={PAD_TOP + CHART_H}
        x2={SVG_W - PAD_RIGHT}
        y2={PAD_TOP + CHART_H}
        stroke="var(--et-ink)"
        strokeWidth={1}
        opacity={0.15}
      />

      {/* Bars */}
      {bars.map((bar, i) => {
        const h = barHeight(bar.valueMinor)
        const x = PAD_LEFT + i * step + (step - barW) / 2
        const y = PAD_TOP + CHART_H - h
        const labelText = bar.label.length > 5 ? bar.label.slice(0, 5) : bar.label

        return (
          <g key={i}>
            <rect
              x={x}
              y={h === 0 ? y - 1 : y}
              width={barW}
              height={h === 0 ? 1 : h}
              rx={Math.min(4, barW / 2)}
              fill={h === 0 ? 'var(--et-bg)' : 'var(--et-accent)'}
              role="img"
              aria-label={`${bar.label}: ${formatCompact(Number(bar.valueMinor), currency)}`}
            />
            {/* X-axis label — rotated for legibility when dense */}
            <text
              x={x + barW / 2}
              y={PAD_TOP + CHART_H + 6}
              textAnchor="end"
              fontSize={bars.length > 20 ? 8 : 9}
              fill="var(--et-muted)"
              transform={`rotate(-45, ${x + barW / 2}, ${PAD_TOP + CHART_H + 6})`}
            >
              {labelText}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
