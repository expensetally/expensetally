import { colors } from '@expense-tally/tokens'

export interface CategoryBarItem {
  label: string
  /** 0–100 */
  pct: number
}

interface CategoryBarsProps {
  items: CategoryBarItem[]
  /** 'powder' = powder-blue card background; 'plain' = no card wrapper */
  variant?: 'powder' | 'plain'
}

function BarList({ items }: { items: CategoryBarItem[] }) {
  return (
    <div className="flex flex-col gap-3.5">
      {items.map((item) => {
        // Guard: clamp pct to [0, 100] so bar width never exceeds 100% or goes negative
        const pct = Math.min(100, Math.max(0, item.pct))
        return (
          <div key={item.label}>
            <div
              className="flex justify-between mb-1.5"
              style={{ fontSize: 14, fontWeight: 600 }}
            >
              <span>{item.label}</span>
              <span>{pct}%</span>
            </div>
            <div
              style={{
                height: 8,
                borderRadius: 100,
                background: colors.blackA08,
              }}
            >
              <div
                style={{
                  width: `${pct}%`,
                  height: '100%',
                  borderRadius: 100,
                  background: colors.black,
                }}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function CategoryBars({ items, variant = 'plain' }: CategoryBarsProps) {
  if (variant === 'powder') {
    return (
      <div
        style={{
          background: colors.powderBlue,
          borderRadius: 24,
          padding: '22px 24px',
        }}
      >
        <BarList items={items} />
      </div>
    )
  }

  return <BarList items={items} />
}
