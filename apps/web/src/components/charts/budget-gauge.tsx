import { colors } from '@expense-tally/tokens'
import { computeGaugeVals } from './gauge-geometry'

export interface GaugeLegendItem {
  label: string
  swatch: 'lime' | 'white' | 'hatch'
}

export interface GaugeLabels {
  w1: string
  w2: string
  pill: string
}

interface BudgetGaugeProps {
  /** Hex color for the first wedge (default: lime) */
  accent?: string
  legend: GaugeLegendItem[]
  labels: GaugeLabels
  /** Optional fractions for the three wedges; must sum to ≤1 */
  fractions?: [number, number, number]
}

export function BudgetGauge({ accent, legend, labels, fractions }: BudgetGaugeProps) {
  const fill1 = accent ?? colors.lime
  const v = computeGaugeVals({ fractions })

  return (
    <div>
      {/* Inline scoped hatch pattern for this chart instance */}
      <svg width="0" height="0" style={{ position: 'absolute' }}>
        <defs>
          <pattern id="gaugeHatchVert" patternUnits="userSpaceOnUse" width="5" height="6">
            <line x1="1" y1="0" x2="1" y2="6" stroke={colors.hatchGrey} strokeWidth="1.1" />
          </pattern>
        </defs>
      </svg>

      <div style={{ position: 'relative' }}>
        <svg viewBox="0 0 260 150" width="100%" height={140}>
          <path d={v.w1} fill={fill1} />
          <path d={v.w2} fill={colors.white} />
          <path
            d={v.w3}
            fill="url(#gaugeHatchVert)"
            stroke={colors.hairline}
            strokeWidth={1}
          />
          <text
            x={v.lx1}
            y={v.ly1}
            textAnchor="middle"
            fontFamily="Urbanist, sans-serif"
            fontSize={18}
            fontWeight={600}
            fill={colors.black}
          >
            {labels.w1}
          </text>
          <text
            x={v.lx2}
            y={v.ly2}
            textAnchor="middle"
            fontFamily="Urbanist, sans-serif"
            fontSize={18}
            fontWeight={600}
            fill={colors.black}
          >
            {labels.w2}
          </text>
          <rect
            x={v.prx}
            y={v.pry}
            width={46}
            height={26}
            rx={13}
            fill={colors.positive}
          />
          <text
            x={v.ptx}
            y={v.pty}
            textAnchor="middle"
            fontFamily="Urbanist, sans-serif"
            fontSize={13}
            fontWeight={600}
            fill={colors.white}
          >
            {labels.pill}
          </text>
        </svg>
      </div>

      <div className="flex flex-col gap-2 mt-2.5">
        {legend.map((item) => (
          <span
            key={item.label}
            className="inline-flex items-center gap-2 text-[13px] font-medium"
          >
            {item.swatch === 'lime' && (
              <span
                className="w-[11px] h-[11px] rounded-full flex-none"
                style={{ background: colors.lime }}
              />
            )}
            {item.swatch === 'white' && (
              <span
                className="w-[11px] h-[11px] rounded-full flex-none border"
                style={{ background: colors.white, borderColor: colors.checkboxIdle }}
              />
            )}
            {item.swatch === 'hatch' && (
              <span
                className="flex-none rounded-sm"
                style={{
                  width: 14,
                  height: 11,
                  background: `repeating-linear-gradient(90deg, ${colors.hatchGrey} 0 1px, transparent 1px 4px)`,
                }}
              />
            )}
            {item.label}
          </span>
        ))}
      </div>
    </div>
  )
}
