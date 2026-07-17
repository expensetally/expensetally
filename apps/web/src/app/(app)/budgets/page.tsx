import { formatMinor } from '@expense-tally/core'
import type { BudgetState } from '@expense-tally/core'
import { colors } from '@expense-tally/tokens'
import { resolvePeriod, fetchBudgetsWithSpend, fetchHomeCurrency, type BudgetRow } from '@/lib/queries'
import { BudgetGauge } from '@/components/charts/budget-gauge'
import { Icon } from '@/components/ui/icon'
import { BudgetTabs } from '@/components/budget-tabs'

// ---------------------------------------------------------------------------
// Next.js App Router: searchParams is a Promise — must be awaited.
// ---------------------------------------------------------------------------
interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Map a budget's threshold state to a progress-bar fill color. */
function barColor(state: BudgetState): string {
  if (state === 'over') return colors.alert
  if (state === 'approaching') return 'var(--et-warn)' // amber — no direct colors entry
  return colors.positive
}

/** Map a budget's threshold state to the right-label text color. */
function labelColor(state: BudgetState): string {
  if (state === 'over') return colors.alert
  if (state === 'approaching') return 'var(--et-warn)'
  return colors.navIdle
}

// ---------------------------------------------------------------------------
// Budget progress row (per-budget)
// ---------------------------------------------------------------------------
interface BudgetProgressRowProps {
  row: BudgetRow
  state: BudgetState
}

function BudgetProgressRow({ row, state }: BudgetProgressRowProps) {
  const fill = Math.min(100, Math.max(0, row.pct))
  const spentStr = formatMinor(row.spentMinor, row.currency)
  const limitStr = formatMinor(row.limitMinor, row.currency)
  const remainingMinor = row.limitMinor - row.spentMinor
  const remainingAbs = remainingMinor < 0n ? remainingMinor * -1n : remainingMinor
  const remainingStr = formatMinor(remainingAbs, row.currency)
  const rightLabel = state === 'over' ? `${remainingStr} over` : `${remainingStr} left`

  return (
    <div
      style={{
        padding: '16px 20px',
        borderBottom: `1px solid ${colors.dividerRow}`,
      }}
      role="region"
      aria-label={`${row.categoryName} budget: ${spentStr} spent of ${limitStr}, ${rightLabel}`}
    >
      {/* Row header: name + remaining label */}
      <div className="flex items-center justify-between mb-2">
        <span style={{ fontSize: 15, fontWeight: 600, color: colors.black }}>
          {row.categoryName}
        </span>
        <span style={{ fontSize: 14, fontWeight: 600, color: labelColor(state), flexShrink: 0 }}>
          {rightLabel}
        </span>
      </div>

      {/* Progress track */}
      <div
        style={{
          height: 7,
          borderRadius: 100,
          background: colors.blackA08,
          marginBottom: 6,
          overflow: 'hidden',
        }}
        role="progressbar"
        aria-valuenow={fill}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${fill}% of budget used`}
      >
        <div
          style={{
            width: `${fill}%`,
            height: '100%',
            borderRadius: 100,
            background: barColor(state),
            transition: 'width 0.3s ease',
          }}
        />
      </div>

      {/* Subline: spent of limit */}
      <span style={{ fontSize: 13, color: colors.mutedText }}>
        {spentStr} of {limitStr}
      </span>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Stat tile
// ---------------------------------------------------------------------------
function StatTile({ icon, value, label }: { icon: React.ReactNode; value: string; label: string }) {
  return (
    <div
      style={{
        background: colors.white,
        borderRadius: 22,
        border: `1px solid ${colors.border}`,
        padding: '20px 22px',
        flex: 1,
        minWidth: 0,
      }}
    >
      <div style={{ marginBottom: 14 }}>{icon}</div>
      <div style={{ fontSize: 30, fontWeight: 600, letterSpacing: '-0.02em' }}>{value}</div>
      <div style={{ fontSize: 13, color: colors.mutedText, marginTop: 2 }}>{label}</div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Categories Budget tab content (server-rendered; passed as RSC prop)
// ---------------------------------------------------------------------------
function CategoriesBudgetContent({
  budgets,
  period,
  homeCurrency,
}: {
  budgets: BudgetRow[]
  period: string
  homeCurrency: string
}) {
  if (budgets.length === 0) {
    return (
      <div
        style={{
          background: colors.white,
          borderRadius: 24,
          border: `1px solid ${colors.border}`,
          padding: '48px 32px',
          textAlign: 'center',
        }}
      >
        <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>No budgets yet</div>
        <div style={{ fontSize: 14, color: colors.mutedText, maxWidth: 340, margin: '0 auto' }}>
          Create budgets in the Expense Tally mobile app to track spending by category.
        </div>
      </div>
    )
  }

  // Aggregate totals for the overall gauge — only budgets in the home currency to avoid
  // meaningless cross-currency addition.
  const homeCurrencyBudgets = budgets.filter((b) => b.currency === homeCurrency)
  const totalBudgetMinor = homeCurrencyBudgets.reduce((sum, b) => sum + b.limitMinor, 0n)
  const totalSpentMinor = homeCurrencyBudgets.reduce((sum, b) => sum + b.spentMinor, 0n)
  const hasTotals = totalBudgetMinor > 0n

  const spentFraction = hasTotals
    ? Math.min(Number(totalSpentMinor) / Number(totalBudgetMinor), 1)
    : 0
  const remainingFraction = hasTotals ? Math.max(1 - spentFraction, 0) : 0
  const gaugeFractions: [number, number, number] = hasTotals
    ? [Math.min(spentFraction, 0.9), 0, Math.min(remainingFraction, 0.9)]
    : [0, 0, 0]

  const spentPct = hasTotals ? Math.round(spentFraction * 100) : 0
  // Overall gauge displays in home currency
  const spentLabel = hasTotals ? formatMinor(totalSpentMinor, homeCurrency) : '—'
  const remainingMinor = totalBudgetMinor - totalSpentMinor
  const remainingLabel = hasTotals ? formatMinor(remainingMinor < 0n ? 0n : remainingMinor, homeCurrency) : '—'
  const totalLabel = hasTotals ? formatMinor(totalBudgetMinor, homeCurrency) : '—'

  return (
    <div className="flex flex-col gap-5">
      {/* Stat tiles row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2,1fr)', gap: 16 }}>
        <StatTile
          icon={
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: colors.cream,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="wallet" size={18} className="text-black" />
            </div>
          }
          value={totalLabel}
          label={`Total budgeted · ${period}`}
        />
        <StatTile
          icon={
            <div
              style={{
                width: 40,
                height: 40,
                borderRadius: '50%',
                background: colors.cream,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <Icon name="layers" size={18} className="text-black" />
            </div>
          }
          value={String(budgets.length)}
          label={budgets.length === 1 ? 'budget' : 'budgets'}
        />
      </div>

      {/* Budget Gauge — overall spend vs total (home-currency budgets only) */}
      <div
        style={{
          background: colors.white,
          borderRadius: 24,
          border: `1px solid ${colors.border}`,
          padding: '22px 24px',
        }}
      >
        <div className="flex items-center gap-2 mb-1">
          <span style={{ fontSize: 17, fontWeight: 600, flex: 1 }}>Overall Budget</span>
        </div>
        <BudgetGauge
          fractions={gaugeFractions}
          labels={{
            w1: `${spentPct}%`,
            w2: '0%',
            pill: `${Math.max(0, 100 - spentPct)}%`,
          }}
          legend={[
            { label: `Spent · ${spentLabel}`, swatch: 'lime' },
            { label: 'Committed · —', swatch: 'white' },
            { label: `Remaining · ${remainingLabel}`, swatch: 'hatch' },
          ]}
        />
      </div>

      {/* Per-budget progress rows — each uses its own currency via row.currency */}
      <div
        style={{
          background: colors.white,
          borderRadius: 24,
          border: `1px solid ${colors.border}`,
          overflow: 'hidden',
        }}
      >
        <div style={{ padding: '18px 20px 12px', borderBottom: `1px solid ${colors.dividerRow}` }}>
          <span style={{ fontSize: 17, fontWeight: 600 }}>By Category</span>
        </div>
        {budgets.map((row) => (
          <BudgetProgressRow key={row.id} row={row} state={row.state} />
        ))}
      </div>

      {/* Display-only notice */}
      <div
        style={{
          background: colors.cream,
          borderRadius: 16,
          padding: '14px 18px',
          display: 'flex',
          alignItems: 'center',
          gap: 10,
        }}
      >
        <Icon name="circle-dollar-sign" size={16} className="text-muted" />
        <span style={{ fontSize: 13, color: colors.mutedText }}>
          Budgets are managed in the Expense Tally mobile app. Web view is display-only in V1.
        </span>
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Financial Goal tab content (placeholder — no live data in V1)
// ---------------------------------------------------------------------------
function FinancialGoalContent() {
  return (
    <div
      style={{
        background: colors.white,
        borderRadius: 24,
        border: `1px solid ${colors.border}`,
        padding: '56px 40px',
        textAlign: 'center',
      }}
    >
      {/* Icon */}
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: '50%',
          background: colors.cream,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          margin: '0 auto 20px',
        }}
      >
        <Icon name="target" size={24} className="text-black" />
      </div>

      <div style={{ fontSize: 20, fontWeight: 600, marginBottom: 8 }}>
        Financial goals are coming soon
      </div>
      <div
        style={{
          fontSize: 14,
          color: colors.mutedText,
          maxWidth: 360,
          margin: '0 auto',
          lineHeight: 1.6,
        }}
      >
        Set savings targets and track progress toward your goals. Available in a future update —
        set up goals in the mobile app to get started.
      </div>

      {/* Coming soon badge */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          marginTop: 24,
          background: colors.cream,
          borderRadius: 9999,
          padding: '8px 18px',
          fontSize: 13,
          fontWeight: 600,
          color: colors.navIdle,
        }}
      >
        Coming soon
      </div>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default async function BudgetsPage({ searchParams }: PageProps) {
  const params = await searchParams
  const period = resolvePeriod(params, new Date())
  const [budgets, homeCurrency] = await Promise.all([
    fetchBudgetsWithSpend(period),
    fetchHomeCurrency(),
  ])

  // Sort: overall (null category) first, then alphabetical by category name
  const sorted = [...budgets].sort((a, b) => {
    if (a.category_id === null && b.category_id !== null) return -1
    if (a.category_id !== null && b.category_id === null) return 1
    return a.categoryName.localeCompare(b.categoryName, undefined, { sensitivity: 'base' })
  })

  return (
    <div style={{ padding: '26px 30px 40px' }}>
      {/* Page header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontSize: 26, fontWeight: 600, letterSpacing: '-0.02em' }}>
            Budget &amp; Goals
          </h1>
          <p style={{ fontSize: 14, color: colors.mutedText, marginTop: 2 }}>{period.label}</p>
        </div>
      </div>

      {/* Two-tab layout — client wrapper drives active tab with local state */}
      <BudgetTabs
        categoriesContent={
          <CategoriesBudgetContent budgets={sorted} period={period.label} homeCurrency={homeCurrency} />
        }
        goalsContent={<FinancialGoalContent />}
      />
    </div>
  )
}
