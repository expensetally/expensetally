/**
 * /reports — Analytics preview page (Phase 2c aspirational surface).
 *
 * ALL data is mock — no live queries, no Supabase calls.
 * The page is clearly marked non-live via <PreviewBanner />.
 *
 * Source anatomy reproduced from:
 *   MOBILE.dc.html lines 477–499 (bar chart / category expenses)
 *   MOBILE.dc.html lines 502–527 (segmented gauge · User Satisfaction)
 *   MOBILE.dc.html lines 529–551 (segmented gauge · Distribution)
 *   MOBILE.dc.html lines 554–567 (comparison · Reduce Spending)
 *   WEB.dc.html   lines 180–187 (Top Categories bars)
 *   WEB.dc.html   lines 222–227 (Segmented Tabs)
 */

import { colors } from '@expense-tally/tokens'
import { BudgetGauge } from '@/components/charts/budget-gauge'
import { CategoryBars } from '@/components/charts/category-bars'
import { ComparisonBars } from '@/components/charts/comparison-bars'
import { PreviewBanner } from '@/components/preview-banner'
import { Icon } from '@/components/ui/icon'

// ---------------------------------------------------------------------------
// MOCK DATA — all data on this page is sample data, never live
// ---------------------------------------------------------------------------

const MOCK_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'reports', label: 'Reports' },
] as const

/** Active tab for this static preview — matches WEB.dc.html line 224 ("Overview" active) */
const MOCK_ACTIVE_TAB = 'overview'

/** User Satisfaction gauge — MOBILE.dc.html lines 515–518 + 522–524 */
const MOCK_SATISFACTION_FRACTIONS: [number, number, number] = [0.45, 0.25, 0.30]
const MOCK_SATISFACTION_LABELS = { w1: '45%', w2: '25%', pill: '30%' }
const MOCK_SATISFACTION_LEGEND = [
  { label: 'Highly Satisfied', swatch: 'lime' as const },
  { label: 'Average', swatch: 'white' as const },
  { label: 'Improvement', swatch: 'hatch' as const },
]

/** Distribution gauge — MOBILE.dc.html lines 538–541 + 545–547 */
const MOCK_DISTRIBUTION_FRACTIONS: [number, number, number] = [0.45, 0.25, 0.30]
const MOCK_DISTRIBUTION_LABELS = { w1: '45%', w2: '25%', pill: '30%' }
const MOCK_DISTRIBUTION_LEGEND = [
  { label: 'Expense Tracking', swatch: 'lime' as const },
  { label: 'Tracking Automation', swatch: 'white' as const },
  { label: 'Budget Set', swatch: 'hatch' as const },
]

/** Top Categories — WEB.dc.html lines 183–185 */
const MOCK_CATEGORY_ITEMS = [
  { label: 'Groceries', pct: 95 },
  { label: 'Entertainment', pct: 65 },
  { label: 'Transportation', pct: 20 },
]

/** Reduce Spending comparison — MOBILE.dc.html lines 562–565 */
const MOCK_COMPARISON = {
  beforePct: 60,
  afterPct: 30,
  statValue: '30%',
  statCaption: 'Reduce overspending',
}

// ---------------------------------------------------------------------------
// Static segmented tabs (server-component, visual-only)
// WEB.dc.html lines 222–227
// ---------------------------------------------------------------------------
function StaticTabs() {
  return (
    <div
      role="tablist"
      style={{
        display: 'inline-flex',
        gap: 8,
        background: colors.cream,
        padding: 6,
        borderRadius: 9999,
      }}
    >
      {MOCK_TABS.map((tab) => {
        const active = tab.value === MOCK_ACTIVE_TAB
        return (
          <span
            key={tab.value}
            role="tab"
            aria-selected={active}
            style={{
              background: active ? colors.charcoal : 'transparent',
              color: active ? colors.white : colors.navIdle,
              fontSize: 14,
              fontWeight: active ? 600 : 500,
              padding: '10px 22px',
              borderRadius: 9999,
              cursor: 'default',
            }}
          >
            {tab.label}
          </span>
        )
      })}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Section label (same eyebrow style as design source annotation labels)
// ---------------------------------------------------------------------------
function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        fontSize: 13,
        fontWeight: 600,
        color: colors.label,
        letterSpacing: '0.04em',
        marginBottom: 14,
      }}
    >
      {children}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Card icon circle (matches MOBILE.dc.html source anatomy for gauge headers)
// ---------------------------------------------------------------------------
function CardIconCircle({ children }: { children: React.ReactNode }) {
  return (
    <div
      style={{
        width: 44,
        height: 44,
        borderRadius: '50%',
        border: `1.5px solid ${colors.hairline}`,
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
// Page
// ---------------------------------------------------------------------------
export default function ReportsPage() {
  return (
    <div style={{ padding: '26px 30px 40px', maxWidth: 1100 }}>

      {/* ------------------------------------------------------------------ */}
      {/* PAGE HEADER                                                          */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          marginBottom: 24,
        }}
      >
        <h1
          style={{
            fontSize: 26,
            fontWeight: 600,
            letterSpacing: '-0.02em',
            margin: 0,
            flex: 1,
          }}
        >
          Reports
        </h1>
        <PreviewBanner />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* SEGMENTED TABS — WEB.dc.html lines 222–227                           */}
      {/* ------------------------------------------------------------------ */}
      <div style={{ marginBottom: 32 }}>
        <StaticTabs />
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* TWO-COLUMN: Gauges                                                   */}
      {/* MOBILE.dc.html lines 502–551                                         */}
      {/* ------------------------------------------------------------------ */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 1fr',
          gap: 24,
          marginBottom: 32,
        }}
      >
        {/* User Satisfaction gauge — lines 502–527 */}
        <div>
          <SectionLabel>SEGMENTED GAUGE · User Satisfaction</SectionLabel>
          <div
            style={{
              background: colors.cream,
              borderRadius: 24,
              padding: '24px 26px 22px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 12,
                marginBottom: 16,
              }}
            >
              <CardIconCircle>
                <Icon name="user" size={19} className="text-black" />
              </CardIconCircle>
              <span style={{ fontSize: 17, fontWeight: 600 }}>
                User Satisfaction
              </span>
            </div>
            <BudgetGauge
              fractions={MOCK_SATISFACTION_FRACTIONS}
              labels={MOCK_SATISFACTION_LABELS}
              legend={MOCK_SATISFACTION_LEGEND}
            />
          </div>
        </div>

        {/* Distribution gauge — lines 529–551 */}
        <div>
          <SectionLabel>SEGMENTED · Distribution</SectionLabel>
          <div
            style={{
              background: colors.cream,
              borderRadius: 24,
              padding: '24px 26px 22px',
            }}
          >
            <BudgetGauge
              fractions={MOCK_DISTRIBUTION_FRACTIONS}
              labels={MOCK_DISTRIBUTION_LABELS}
              legend={MOCK_DISTRIBUTION_LEGEND}
            />
          </div>
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* TOP CATEGORIES — WEB.dc.html lines 180–187                           */}
      {/* ------------------------------------------------------------------ */}
      <div style={{ marginBottom: 32 }}>
        <SectionLabel>CATEGORY BARS · Top Categories</SectionLabel>
        <div style={{ maxWidth: 520 }}>
          <CategoryBars items={MOCK_CATEGORY_ITEMS} variant="powder" />
        </div>
      </div>

      {/* ------------------------------------------------------------------ */}
      {/* BEFORE / AFTER — MOBILE.dc.html lines 554–567                        */}
      {/* ------------------------------------------------------------------ */}
      <div>
        <SectionLabel>COMPARISON · Reduce Spending</SectionLabel>
        <div
          style={{
            background: colors.cream,
            borderRadius: 24,
            padding: '26px 30px 24px',
            maxWidth: 460,
          }}
        >
          {/* Card header — piggy-bank icon + title (lines 556–558) */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 12,
              marginBottom: 24,
            }}
          >
            <CardIconCircle>
              <Icon name="piggy-bank" size={20} className="text-black" />
            </CardIconCircle>
            <span style={{ fontSize: 18, fontWeight: 600 }}>
              Reduce Spending
            </span>
          </div>

          <ComparisonBars
            beforePct={MOCK_COMPARISON.beforePct}
            afterPct={MOCK_COMPARISON.afterPct}
            statValue={MOCK_COMPARISON.statValue}
            statCaption={MOCK_COMPARISON.statCaption}
          />
        </div>
      </div>
    </div>
  )
}
