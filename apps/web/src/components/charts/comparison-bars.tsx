import { colors } from '@expense-tally/tokens'

/**
 * ComparisonBars — "Before / After" split-bar chart.
 *
 * Reproduces the MOBILE.dc.html "COMPARISON · Reduce Spending" anatomy
 * (lines 554–567): a full-height "Before" solid bar beside a vertically-split
 * "After" bar (hatch top + lime bottom), with a numeric call-out to the right.
 *
 * All values are plain numbers (percentages 0–100). Server-component-safe.
 */
export interface ComparisonBarsProps {
  /** Label for the left (before) bar */
  beforeLabel?: string
  /** Percentage fill of the before bar (0–100) */
  beforePct: number
  /** Label for the right (after) bar */
  afterLabel?: string
  /**
   * Percentage of the after bar that is the "good" (lime) portion —
   * the remainder is rendered as a hatch overlay.
   */
  afterPct: number
  /** Headline statistic shown to the right (e.g. "30%") */
  statValue: string
  /** Caption beneath the statistic */
  statCaption: string
  /** Bar height in px (default 152) */
  barHeight?: number
}

export function ComparisonBars({
  beforeLabel = 'Before',
  beforePct,
  afterLabel = 'After',
  afterPct,
  statValue,
  statCaption,
  barHeight = 152,
}: ComparisonBarsProps) {
  const clamp = (n: number) => Math.min(100, Math.max(0, n))
  const bPct = clamp(beforePct)
  const aPct = clamp(afterPct)
  // Hatch section occupies the portion above afterPct
  const hatchPct = 100 - aPct

  return (
    <div style={{ display: 'flex', alignItems: 'flex-end', gap: 24 }}>
      {/* Bars */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-end',
          gap: 16,
          height: barHeight + 20, // + label row
        }}
      >
        {/* Before bar */}
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 66,
              height: barHeight,
              background: colors.powderBlue,
              borderRadius: 16,
              display: 'flex',
              alignItems: 'flex-start',
              justifyContent: 'center',
              paddingTop: 16,
              fontSize: 15,
              fontWeight: 600,
            }}
          >
            {bPct}%
          </div>
          <div style={{ fontSize: 13, color: colors.muted, marginTop: 10 }}>
            {beforeLabel}
          </div>
        </div>

        {/* After bar — split: hatch top + lime bottom */}
        <div style={{ textAlign: 'center' }}>
          <div
            style={{
              width: 66,
              height: barHeight,
              borderRadius: 16,
              overflow: 'hidden',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            {/* Hatch portion (top — the "before excess") */}
            <div
              style={{
                height: `${hatchPct}%`,
                background: `repeating-linear-gradient(45deg, ${colors.hatchGreyLight} 0 2px, transparent 2px 6px)`,
                border: `1px solid ${colors.hairline}`,
                borderBottom: 'none',
                borderRadius: '16px 16px 0 0',
                flexShrink: 0,
              }}
            />
            {/* Lime portion (bottom — the "after" achievement) */}
            <div
              style={{
                height: `${aPct}%`,
                background: colors.lime,
                display: 'flex',
                alignItems: 'flex-start',
                justifyContent: 'center',
                paddingTop: 12,
                fontSize: 15,
                fontWeight: 600,
                flexShrink: 0,
              }}
            >
              {aPct}%
            </div>
          </div>
          <div style={{ fontSize: 13, color: colors.muted, marginTop: 10 }}>
            {afterLabel}
          </div>
        </div>
      </div>

      {/* Stat call-out */}
      <div style={{ paddingBottom: 34 }}>
        <div
          style={{ fontSize: 32, fontWeight: 600, letterSpacing: '-0.02em' }}
        >
          {statValue}
        </div>
        <div
          style={{
            fontSize: 14,
            color: colors.muted,
            maxWidth: 96,
            lineHeight: 1.35,
            marginTop: 4,
          }}
        >
          {statCaption}
        </div>
      </div>
    </div>
  )
}
