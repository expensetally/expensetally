import { Suspense } from 'react'
import {
  spendByCategory,
  spendOverTime,
  periodTotals,
  formatMinor,
} from '@expense-tally/core'
import { colors } from '@expense-tally/tokens'
import {
  resolvePeriod,
  fetchExpensesInRange,
  fetchHomeCurrency,
  fetchCategoriesMap,
  fetchBudgetsWithSpend,
} from '@/lib/queries'
import { createServerSupabase } from '@/lib/supabase/server'
import { AreaChart } from '@/components/charts/area-chart'
import { BudgetGauge } from '@/components/charts/budget-gauge'
import { CategoryBars } from '@/components/charts/category-bars'
import { DataTable } from '@/components/ui/data-table'
import { Badge } from '@/components/ui/badge'
import { Icon } from '@/components/ui/icon'
import { DashboardTabs } from '@/components/dashboard-tabs'
import type { DashExpense } from '@expense-tally/core'

// ---------------------------------------------------------------------------
// Next 16: searchParams is a Promise — must be awaited.
// ---------------------------------------------------------------------------
interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/** Compute the current ISO week range (Mon–Sun) for "This Week" tile. */
function currentWeekRange(now: Date): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const isoDate = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
  const dow = now.getDay() // 0=Sun
  const daysFromMon = dow === 0 ? 6 : dow - 1
  const mon = new Date(now)
  mon.setDate(now.getDate() - daysFromMon)
  const nextMon = new Date(mon)
  nextMon.setDate(mon.getDate() + 7)
  return { from: isoDate(mon), to: isoDate(nextMon) }
}

/** Map spendOverTime buckets → normalised SVG y-values for AreaChart.
 *  Returns two identical series (upper = lower = flat scaled curve) so the
 *  chart renders a single-line area band. SVG y is inverted: 0 = top. */
function toAreaSeries(
  buckets: { bucket: string; totalMinor: bigint }[]
): { upper: number[]; lower: number[] } {
  if (buckets.length === 0) return { upper: [], lower: [] }
  const vals = buckets.map((b) => Number(b.totalMinor))
  const max = Math.max(...vals, 1)
  const VIEW_H = 170
  const PAD_TOP = 20
  const PAD_BOT = 10
  const range = VIEW_H - PAD_TOP - PAD_BOT
  // Higher spend → lower SVG y (closer to top)
  const upper = vals.map((v) => PAD_TOP + range * (1 - v / max))
  // lower series slightly below to create a visible band
  const lower = upper.map((y) => Math.min(y + 24, VIEW_H - PAD_BOT))
  return { upper, lower }
}

// ---------------------------------------------------------------------------
// Stat tile
// ---------------------------------------------------------------------------
function StatTile({
  icon,
  value,
  label,
  badge,
  lime,
}: {
  icon: React.ReactNode
  value: string
  label: string
  badge?: React.ReactNode
  lime?: boolean
}) {
  const bg = lime ? colors.lime : colors.white
  const border = lime ? undefined : `1px solid ${colors.border}`
  return (
    <div
      style={{
        background: bg,
        borderRadius: 22,
        padding: '22px 24px',
        border,
        flex: 1,
        minWidth: 0,
      }}
    >
      <div className="flex justify-between items-start">
        {icon}
        {badge}
      </div>
      <div
        style={{
          fontSize: 34,
          fontWeight: 600,
          letterSpacing: '-0.02em',
          marginTop: 16,
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: 14, color: lime ? colors.onCream3A : colors.muted, marginTop: 2 }}>
        {label}
      </div>
    </div>
  )
}

/** Icon circle for stat tiles */
function IconCircle({
  children,
  lime,
}: {
  children: React.ReactNode
  lime?: boolean
}) {
  return (
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: '50%',
        background: lime ? colors.blackA06 : colors.cream,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        flexShrink: 0,
      }}
    >
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Recent Transaction row shape
// ---------------------------------------------------------------------------
interface TxRow {
  id: string
  merchant: string
  category: string
  date: string
  amount: string
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------
export default async function DashboardPage({ searchParams }: PageProps) {
  const params = await searchParams
  const period = resolvePeriod(params, new Date())

  // Session — derive first name
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const fullName: string =
    (user?.user_metadata?.full_name as string | undefined) ??
    user?.email?.split('@')[0] ??
    'there'
  const firstName = fullName.split(' ')[0] ?? fullName

  // This-week range for the lime tile
  const weekRange = currentWeekRange(new Date())

  // Fetch all data in parallel
  const [rawExpenses, homeCurrency, categoriesMap, budgets, weekRawExpenses] =
    await Promise.all([
      fetchExpensesInRange(period.from, period.to),
      fetchHomeCurrency(),
      fetchCategoriesMap(),
      fetchBudgetsWithSpend(period),
      fetchExpensesInRange(weekRange.from, weekRange.to),
    ])

  // Convert DB rows → DashExpense (bigint amounts)
  const expenses: DashExpense[] = rawExpenses.map((e) => ({
    merchant: e.merchant,
    amount_minor: BigInt(e.amount_minor),
    currency: e.currency,
    spent_on: e.spent_on,
    category_id: e.category_id ?? null,
  }))

  const weekExpenses: DashExpense[] = weekRawExpenses.map((e) => ({
    merchant: e.merchant,
    amount_minor: BigInt(e.amount_minor),
    currency: e.currency,
    spent_on: e.spent_on,
    category_id: e.category_id ?? null,
  }))

  // Aggregations
  const totals = periodTotals(expenses, homeCurrency)
  const weekTotals = periodTotals(weekExpenses, homeCurrency)
  const byCategory = spendByCategory(expenses, homeCurrency)

  // Distinct category count (categories with at least 1 expense)
  const categoryCount = new Set(
    expenses.filter((e) => e.category_id !== null).map((e) => e.category_id)
  ).size

  // Time series for AreaChart
  const fromDate = new Date(period.from)
  const toDate = new Date(period.to)
  const daysDiff = Math.round(
    (toDate.getTime() - fromDate.getTime()) / (1000 * 60 * 60 * 24)
  )
  const granularity: 'day' | 'month' = daysDiff <= 35 ? 'day' : 'month'
  const timeSeries = spendOverTime(expenses, homeCurrency, granularity, {
    from: period.from,
    to: period.to,
  })
  const areaSeries = toAreaSeries(timeSeries)

  // Weekday labels — derive from period range
  const weekdayLabels = (() => {
    if (timeSeries.length === 0) return undefined
    if (timeSeries.length <= 7) {
      // Show actual bucket labels abbreviated
      return timeSeries
        .map((b) => {
          // b.bucket is YYYY-MM-DD for day granularity
          if (b.bucket.length === 10) {
            const d = new Date(b.bucket + 'T00:00:00')
            return d.toLocaleDateString('en-US', { weekday: 'short' })
          }
          // Month granularity: show short month
          const [, mm] = b.bucket.split('-')
          return new Date(2000, parseInt(mm ?? '1', 10) - 1).toLocaleDateString('en-US', {
            month: 'short',
          })
        })
        .slice(0, 7)
    }
    return undefined // default Sun–Sat
  })()

  // Recent transactions (latest 5)
  const recentRaw = rawExpenses.slice(0, 5)
  const txRows: TxRow[] = recentRaw.map((e, i) => ({
    id: String(i),
    merchant: e.merchant,
    category: e.category_id ? (categoriesMap.get(e.category_id) ?? 'Uncategorised') : 'Uncategorised',
    date: (() => {
      const d = new Date(e.spent_on + 'T00:00:00')
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
    })(),
    amount: '−' + formatMinor(BigInt(e.amount_minor), e.currency),
  }))

  // Budget gauge — only aggregate budgets in the home currency; summing across
  // currencies would produce a meaningless total (mirrors the Budgets page).
  const homeCurrencyBudgets = budgets.filter((b) => b.currency === homeCurrency)
  const totalBudgetMinor = homeCurrencyBudgets.reduce((sum, b) => sum + b.limitMinor, 0n)
  const totalSpentMinor = homeCurrencyBudgets.reduce((sum, b) => sum + b.spentMinor, 0n)
  const hasBudgets = budgets.length > 0 && totalBudgetMinor > 0n
  const spentFraction = hasBudgets
    ? Math.min(Number(totalSpentMinor) / Number(totalBudgetMinor), 1)
    : 0
  const remainingFraction = hasBudgets ? Math.max(1 - spentFraction, 0) : 0
  // "Committed" wedge: no V1 data source — set to 0 (documented placeholder).
  // Wedge fractions must sum ≤ 1; remaining absorbs the committed gap.
  const gaugeFractions: [number, number, number] = hasBudgets
    ? [
        Math.min(spentFraction, 0.9),          // w1 = Spent (lime)
        0,                                       // w2 = Committed (placeholder, 0)
        Math.min(remainingFraction, 0.9),        // w3 = Remaining (hatch)
      ]
    : [0, 0, 0]

  const spentLabel = hasBudgets
    ? formatMinor(totalSpentMinor, homeCurrency)
    : '—'
  const remainingLabel = hasBudgets
    ? formatMinor(totalBudgetMinor - totalSpentMinor, homeCurrency)
    : '—'
  const spentPct = hasBudgets ? Math.round(spentFraction * 100) : 0

  // Top categories for CategoryBars
  const topCats = byCategory.slice(0, 5).map((c) => ({
    label: c.category_id
      ? (categoriesMap.get(c.category_id) ?? 'Uncategorised')
      : 'Uncategorised',
    pct: c.pct,
  }))

  // Export URL: forward current period params
  const exportParams = new URLSearchParams({ from: period.from, to: period.to })
  const exportHref = `/dashboard/export?${exportParams.toString()}`

  const hasData = expenses.length > 0

  // ---------------------------------------------------------------------------
  // AreaChart header actions (two circular icon buttons)
  // ---------------------------------------------------------------------------
  const chartHeaderActions = (
    <>
      <div
        style={{
          width: 42,
          height: 42,
          borderRadius: '50%',
          background: colors.blackA06,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        }}
      >
        <Icon name="calendar" size={18} className="text-black" />
      </div>
      <a
        href={exportHref}
        download
        title="Download CSV"
        style={{
          width: 42,
          height: 42,
          borderRadius: '50%',
          background: colors.white,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
          textDecoration: 'none',
        }}
      >
        <Icon name="arrow-up-right" size={18} className="text-black" />
      </a>
    </>
  )

  return (
    <div style={{ display: 'flex', gap: 22, padding: '26px 30px 30px', flex: 1 }}>
      {/* ------------------------------------------------------------------ */}
      {/* LEFT COLUMN                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
        }}
      >
        {/* Greeting + period tabs */}
        <div className="flex items-center gap-3.5">
          <div
            style={{
              fontSize: 26,
              fontWeight: 600,
              letterSpacing: '-0.02em',
              flex: 1,
            }}
          >
            Hello {firstName}! 👋
          </div>
          <Suspense
            fallback={
              <div
                style={{
                  height: 46,
                  width: 260,
                  borderRadius: 9999,
                  background: colors.cream,
                }}
              />
            }
          >
            <DashboardTabs />
          </Suspense>
        </div>

        {/* Stat tiles */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 18 }}>
          {/* Total Expenses */}
          <StatTile
            icon={
              <IconCircle>
                <Icon name="hand-coins" size={20} className="text-black" />
              </IconCircle>
            }
            value={formatMinor(totals.homeTotalMinor, homeCurrency)}
            label="Total Expenses"
            badge={undefined /* no prior-period data to compute trend — omitted per D-W2 */}
          />

          {/* Categories */}
          <StatTile
            icon={
              <IconCircle>
                <Icon name="layers" size={20} className="text-black" />
              </IconCircle>
            }
            value={String(categoryCount)}
            label="Categories"
          />

          {/* This Week — lime tile */}
          <StatTile
            lime
            icon={
              <IconCircle lime>
                <Icon name="calendar" size={20} className="text-black" />
              </IconCircle>
            }
            value={formatMinor(weekTotals.homeTotalMinor, homeCurrency)}
            label="This Week"
            badge={
              /* No prior-week data available — badge omitted per D-W2 */
              undefined
            }
          />
        </div>

        {/* Area chart */}
        <AreaChart
          value={formatMinor(totals.homeTotalMinor, homeCurrency)}
          title="Expense Overview"
          headerIcon="hand-coins"
          headerActions={chartHeaderActions}
          series={areaSeries}
          focusLabel={formatMinor(totals.homeTotalMinor, homeCurrency)}
          weekdays={weekdayLabels}
        />

        {/* Recent Transactions */}
        <div
          style={{
            background: colors.white,
            borderRadius: 24,
            border: `1px solid ${colors.border}`,
            overflow: 'hidden',
          }}
        >
          <div className="flex items-center px-6 pt-5 pb-3.5">
            <span style={{ fontSize: 18, fontWeight: 600, flex: 1 }}>
              Recent Transactions
            </span>
            <a
              href="/expenses"
              style={{
                fontSize: 14,
                fontWeight: 600,
                color: colors.olive,
                textDecoration: 'none',
              }}
            >
              See all
            </a>
          </div>

          {hasData ? (
            <DataTable<TxRow>
              columns={[
                {
                  key: 'merchant',
                  header: 'MERCHANT',
                  render: (row) => (
                    <span className="flex items-center gap-3 font-semibold" style={{ fontSize: 15 }}>
                      <span
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 11,
                          background: colors.cream,
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <Icon name="shopping-cart" size={18} className="text-black" />
                      </span>
                      {row.merchant}
                    </span>
                  ),
                },
                {
                  key: 'category',
                  header: 'CATEGORY',
                  render: (row) => (
                    <span style={{ fontSize: 14, color: colors.navIdle }}>{row.category}</span>
                  ),
                },
                {
                  key: 'date',
                  header: 'DATE',
                  render: (row) => (
                    <span style={{ fontSize: 14, color: colors.muted }}>{row.date}</span>
                  ),
                },
                {
                  key: 'amount',
                  header: 'AMOUNT',
                  align: 'right',
                  render: (row) => (
                    <span style={{ fontSize: 15, fontWeight: 600 }}>{row.amount}</span>
                  ),
                },
              ]}
              rows={txRows}
              rowKey={(r) => r.id}
            />
          ) : (
            <div
              className="px-6 pb-6 text-center"
              style={{ color: colors.muted, fontSize: 14 }}
            >
              No expenses in this period.{' '}
              <a href="/expenses/new" style={{ color: colors.olive, fontWeight: 600 }}>
                Add one
              </a>
              .
            </div>
          )}
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* RIGHT RAIL                                                           */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          width: 300,
          flexShrink: 0,
          display: 'flex',
          flexDirection: 'column',
          gap: 22,
        }}
      >
        {/* Budget Gauge */}
        <div
          style={{
            background: colors.white,
            borderRadius: 24,
            border: `1px solid ${colors.border}`,
            padding: '22px 24px',
          }}
        >
          <div className="flex items-center gap-2.5 mb-2">
            <span style={{ fontSize: 17, fontWeight: 600, flex: 1 }}>Budget Used</span>
            <Icon name="ellipsis" size={18} className="text-muted" />
          </div>

          {hasBudgets ? (
            <BudgetGauge
              fractions={gaugeFractions}
              labels={{
                w1: `${spentPct}%`,
                w2: '0%', /* Committed wedge — placeholder (no V1 source) */
                pill: `${100 - spentPct}%`,
              }}
              legend={[
                { label: `Spent · ${spentLabel}`, swatch: 'lime' },
                { label: 'Committed · —', swatch: 'white' }, /* placeholder */
                { label: `Remaining · ${remainingLabel}`, swatch: 'hatch' },
              ]}
            />
          ) : (
            <div
              style={{
                textAlign: 'center',
                color: colors.muted,
                fontSize: 14,
                padding: '24px 0',
              }}
            >
              No budgets set yet.
            </div>
          )}
        </div>

        {/* Top Categories — powder-blue card */}
        <div
          style={{
            background: colors.powderBlue,
            borderRadius: 24,
            padding: '22px 24px',
          }}
        >
          <div style={{ fontSize: 17, fontWeight: 600, marginBottom: 16 }}>
            Top Categories
          </div>
          {topCats.length > 0 ? (
            <CategoryBars items={topCats} variant="plain" />
          ) : (
            <div style={{ fontSize: 14, color: colors.navIdle }}>
              No category data yet.
            </div>
          )}
        </div>

        {/* AI Card — PLACEHOLDER (non-live, clearly aspirational) */}
        <div
          style={{
            background: colors.black,
            borderRadius: 24,
            padding: '22px 24px',
            color: colors.white,
          }}
        >
          {/* Bot icon in lime-tinted circle */}
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              background: colors.limeA15,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              marginBottom: 14,
            }}
          >
            <span style={{ color: colors.lime, display: 'flex' }}>
              <Icon name="bot" size={20} />
            </span>
          </div>
          <div style={{ fontSize: 17, fontWeight: 600 }}>Ask Sundae AI</div>
          <div
            style={{
              fontSize: 13,
              color: colors.darkCardMuted,
              marginTop: 4,
              lineHeight: 1.5,
            }}
          >
            Get AI-powered tips to cut overspending this month.
          </div>
          {/* "Start a chat" — placeholder; /ai route planned for Phase 2c */}
          <a
            href="/ai"
            style={{
              display: 'block',
              marginTop: 16,
              width: '100%',
              background: colors.lime,
              color: colors.black,
              fontSize: 14,
              fontWeight: 600,
              padding: 12,
              borderRadius: 9999,
              textAlign: 'center',
              textDecoration: 'none',
              boxSizing: 'border-box',
            }}
          >
            Start a chat
          </a>
        </div>
      </div>
    </div>
  )
}
