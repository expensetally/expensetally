/**
 * Pure SVG donut chart. No external chart libraries.
 *
 * Accessibility:
 *  - role="img" + aria-label summarises the breakdown
 *  - A visually-hidden <table> exposes the data to screen readers
 *
 * Palette derived from design tokens (cream, lime, info, neutrals).
 */

export interface DonutSegment {
  label: string
  valueMinor: bigint
  currency: string
}

interface DonutProps {
  segments: DonutSegment[]
  /** Formatted total shown in the center hole */
  totalLabel: string
}

// Palette: 8 slots, cycling. Derived from design-system tokens.
const PALETTE = [
  '#e7fe55', // accent (lime)
  '#bee7eb', // info (pastel blue)
  '#d3e84d', // accent-deep
  '#a9d4a8', // tint: soft green
  '#f5c9a4', // pastel peach (from design-system §1)
  '#c8c9be', // warm gray tint
  '#f2c9e1', // pastel pink
  '#b8d4f0', // pastel periwinkle
]


function polarToCartesian(
  cx: number,
  cy: number,
  r: number,
  angleDeg: number
): [number, number] {
  const rad = ((angleDeg - 90) * Math.PI) / 180
  return [cx + r * Math.cos(rad), cy + r * Math.sin(rad)]
}

function arcPath(
  cx: number,
  cy: number,
  outerR: number,
  innerR: number,
  startDeg: number,
  endDeg: number
): string {
  // Clamp sweep to avoid degenerate arcs when a segment is 100%
  const sweep = Math.min(endDeg - startDeg, 359.999)
  const [ox1, oy1] = polarToCartesian(cx, cy, outerR, startDeg)
  const [ox2, oy2] = polarToCartesian(cx, cy, outerR, startDeg + sweep)
  const [ix1, iy1] = polarToCartesian(cx, cy, innerR, startDeg + sweep)
  const [ix2, iy2] = polarToCartesian(cx, cy, innerR, startDeg)
  const large = sweep > 180 ? 1 : 0
  return [
    `M ${ox1} ${oy1}`,
    `A ${outerR} ${outerR} 0 ${large} 1 ${ox2} ${oy2}`,
    `L ${ix1} ${iy1}`,
    `A ${innerR} ${innerR} 0 ${large} 0 ${ix2} ${iy2}`,
    'Z',
  ].join(' ')
}

export function Donut({ segments, totalLabel }: DonutProps) {
  const size = 200
  const cx = size / 2
  const cy = size / 2
  const outerR = 88
  const innerR = 58

  // Calculate total for aria-label and degenerate guard
  const total = segments.reduce((acc, s) => acc + s.valueMinor, 0n)

  // Build arc segments
  let cursor = 0
  const arcs = segments.map((seg, i) => {
    const pct = total > 0n ? Number((seg.valueMinor * 36000n) / total) / 100 : 0
    const startDeg = cursor
    const endDeg = cursor + pct
    cursor = endDeg
    return { seg, startDeg, endDeg, color: PALETTE[i % PALETTE.length]! }
  })

  // Build accessible aria-label
  const ariaLabel =
    segments.length === 0
      ? 'Donut chart: no data'
      : `Donut chart: total ${totalLabel}. Breakdown: ${segments
          .map((s) => `${s.label} (${total > 0n ? Math.round(Number((s.valueMinor * 100n) / total)) : 0}%)`)
          .join(', ')}.`

  return (
    <div className="relative inline-flex flex-col items-center">
      {/* SVG chart */}
      <svg
        width={size}
        height={size}
        viewBox={`0 0 ${size} ${size}`}
        role="img"
        aria-label={ariaLabel}
      >
        {segments.length === 0 ? (
          // Empty ring
          <circle
            cx={cx}
            cy={cy}
            r={(outerR + innerR) / 2}
            fill="none"
            stroke="var(--et-bg)"
            strokeWidth={outerR - innerR}
          />
        ) : (
          arcs.map(({ seg, startDeg, endDeg, color }, i) => (
            <path
              key={i}
              d={arcPath(cx, cy, outerR, innerR, startDeg, endDeg)}
              fill={color}
              stroke="var(--et-surface)"
              strokeWidth={2}
            >
              <title>{seg.label}</title>
            </path>
          ))
        )}

        {/* Center hole label */}
        <text
          x={cx}
          y={cy - 6}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={13}
          fontWeight={600}
          fill="var(--et-ink)"
        >
          {totalLabel}
        </text>
        <text
          x={cx}
          y={cy + 12}
          textAnchor="middle"
          dominantBaseline="middle"
          fontSize={10}
          fill="var(--et-muted)"
        >
          total
        </text>
      </svg>

      {/* Visually-hidden data table for screen readers */}
      <div className="sr-only" aria-hidden={false}>
        <table>
          <caption>Spending by category</caption>
          <thead>
            <tr>
              <th scope="col">Category</th>
              <th scope="col">Amount</th>
              <th scope="col">Share</th>
            </tr>
          </thead>
          <tbody>
            {segments.map((seg, i) => (
              <tr key={i}>
                <td>{seg.label}</td>
                <td>{seg.currency} {seg.valueMinor.toString()}</td>
                <td>
                  {total > 0n
                    ? `${Math.round(Number((seg.valueMinor * 100n) / total))}%`
                    : '0%'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Legend dots */}
      {segments.length > 0 && (
        <div className="mt-3 flex flex-wrap justify-center gap-x-3 gap-y-1 max-w-[220px]">
          {arcs.map(({ seg, color }, i) => (
            <span key={i} className="flex items-center gap-1 text-xs text-[var(--et-ink)]">
              <span
                className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: color }}
                aria-hidden="true"
              />
              {seg.label}
            </span>
          ))}
        </div>
      )}
    </div>
  )
}
