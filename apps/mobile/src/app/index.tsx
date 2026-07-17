/**
 * / — Home / Dashboard screen.
 *
 * Primary tab (NavKey "home"). Task 2: filled with live data widgets.
 *
 * Live widgets (D-M3):
 *   - Period SegmentedTabs (Week / Month / Year)
 *   - StatTile — period total spend + expense count (LIVE)
 *   - SurfaceCard row — This Week spend + top category count (LIVE)
 *   - AreaChart — spendOverTime for the selected period (LIVE)
 *   - Recent transactions list — latest 4 expenses (LIVE)
 *   - SegmentedGauge — budget used (home-currency, LIVE; committed=0 placeholder)
 *   - CategoryBars — top 5 categories (LIVE)
 *   - AI card — "Ask Sundae AI" + "Start a chat" → /ai (PLACEHOLDER)
 *
 * getUser is called ONCE; both the greeting first-name and HeaderBar user
 * are derived from that single response.
 */

import { useEffect, useState, useCallback } from 'react'
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import {
  spendByCategory,
  spendOverTime,
  periodTotals,
  formatMinor,
  monthRange,
} from '@expense-tally/core'
import type { DashExpense } from '@expense-tally/core'
import { theme } from '../lib/theme'
import { supabase } from '../lib/supabase'
import { fetchBudgets, fetchCurrentMonthExpenses } from '../lib/budgets'
import { fetchCategories } from '../lib/categories'
import { BottomNav } from '../components/bottom-nav'
import { CaptureFab } from '../components/capture-fab'
import { HeaderBar, deriveHeaderUser } from '../components/header-bar'
import { SegmentedTabs } from '../components/ui/segmented-tabs'
import { StatTile } from '../components/ui/stat-tile'
import { SurfaceCard } from '../components/ui/surface-card'
import { AmountText } from '../components/ui/amount-text'
import { Button } from '../components/ui/button'
import { Icon } from '../components/ui/icon'
import { AreaChart } from '../components/charts/area-chart'
import { SegmentedGauge } from '../components/charts/segmented-gauge'
import { CategoryBars } from '../components/charts/category-bars'

// ── SVG viewport constants (must match AreaChart internals) ──────────────────
const AREA_VIEW_H = 150
const AREA_PAD_TOP = 16
const AREA_PAD_BOT = 10

// ── Period definitions ────────────────────────────────────────────────────────

type PeriodKey = 'week' | 'month' | 'year'

const PERIOD_OPTIONS = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
] as const

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

function periodRange(key: PeriodKey, now: Date): { from: string; to: string; granularity: 'day' | 'month' } {
  const today = new Date(now)
  if (key === 'week') {
    // ISO week: Mon–Sun. Compute Monday of current week.
    const dow = today.getDay() // 0=Sun
    const daysFromMon = dow === 0 ? 6 : dow - 1
    const mon = new Date(today)
    mon.setDate(today.getDate() - daysFromMon)
    const nextMon = new Date(mon)
    nextMon.setDate(mon.getDate() + 7)
    return { from: isoDate(mon), to: isoDate(nextMon), granularity: 'day' }
  }
  if (key === 'year') {
    const y = today.getFullYear()
    return { from: `${y}-01-01`, to: `${y + 1}-01-01`, granularity: 'month' }
  }
  // month (default)
  const { from, to } = monthRange(today.getFullYear(), today.getMonth() + 1)
  return { from, to, granularity: 'day' }
}

// ── AreaChart series mapping ──────────────────────────────────────────────────

/**
 * Map spendOverTime buckets → SVG y-coordinates for AreaChart.
 * SVG y is inverted: 0 = top, AREA_VIEW_H = bottom.
 * Higher spend → smaller y (closer to top of chart).
 * Returns upper + lower series (lower = upper + band offset) for the hatch band.
 */
function toAreaSeries(
  buckets: { bucket: string; totalMinor: bigint }[]
): { upper: number[]; lower: number[] } {
  if (buckets.length === 0) return { upper: [], lower: [] }
  const vals = buckets.map((b) => Number(b.totalMinor))
  const max = Math.max(...vals, 1)
  const range = AREA_VIEW_H - AREA_PAD_TOP - AREA_PAD_BOT
  // Invert: high spend → low SVG y (higher on screen)
  const upper = vals.map((v) => AREA_PAD_TOP + range * (1 - v / max))
  // lower series slightly below to create a visible hatch band
  const lower = upper.map((y) => Math.min(y + 24, AREA_VIEW_H - AREA_PAD_BOT))
  return { upper, lower }
}

/** Derive axis labels from time-series buckets (≤7 shown; else undefined for default). */
function toAxisLabels(
  buckets: { bucket: string; totalMinor: bigint }[],
  granularity: 'day' | 'month'
): string[] | undefined {
  if (buckets.length === 0 || buckets.length > 7) return undefined
  return buckets.map((b) => {
    if (granularity === 'day' && b.bucket.length === 10) {
      // YYYY-MM-DD → short weekday
      const d = new Date(b.bucket + 'T00:00:00')
      return d.toLocaleDateString('en-US', { weekday: 'short' })
    }
    // YYYY-MM → short month
    const [, mm] = b.bucket.split('-')
    return new Date(2000, parseInt(mm ?? '1', 10) - 1).toLocaleDateString('en-US', { month: 'short' })
  })
}

// ── Dashboard data shape ──────────────────────────────────────────────────────

interface DashboardData {
  /** Period aggregations */
  periodTotalMinor: bigint
  expenseCount: number
  /** This-week total (always from current week regardless of period tab) */
  weekTotalMinor: bigint
  /** Time-series for AreaChart (already mapped to SVG y-coords) */
  areaSeries: { upper: number[]; lower: number[] }
  axisLabels: string[] | undefined
  /** Recent transactions (latest 4) */
  recentTxs: { id: string; merchant: string; category: string; date: string; amount: string }[]
  /** Budget gauge */
  hasBudgets: boolean
  gaugeFractions: [number, number, number]
  gaugeLabels: { w1: string; w2: string; pill: string }
  gaugeLegend: { label: string; swatch: 'accent' | 'white' | 'hatch' }[]
  /** Top categories */
  topCategories: { label: string; pct: number }[]
  /** Distinct category count */
  categoryCount: number
  /** Home currency */
  homeCurrency: string
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function HomeScreen() {
  const router = useRouter()

  // ── Single getUser call — derive both greeting and HeaderBar user ─────────
  const [firstName, setFirstName] = useState<string>('there')
  const [headerUser, setHeaderUser] = useState({ name: 'You', initial: 'Y' })
  const [userId, setUserId] = useState<string | null>(null)

  useEffect(() => {
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return
      const derived = deriveHeaderUser(user)
      setHeaderUser(derived)
      setFirstName(derived.name.split(' ')[0] ?? derived.name)
      setUserId(user.id)
    })
  }, [])

  // ── Period tab ────────────────────────────────────────────────────────────
  const [period, setPeriod] = useState<PeriodKey>('month')

  // ── Dashboard data ────────────────────────────────────────────────────────
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  const load = useCallback(async (periodKey: PeriodKey, uid: string) => {
    setLoading(true)
    try {
      const now = new Date()
      const { from, to, granularity } = periodRange(periodKey, now)
      const weekRange = periodRange('week', now)

      // Home currency from the user profile. Reuse the uid resolved at mount
      // rather than calling getUser() again — this also lets the caller gate the
      // fetch on a confirmed session (avoids the fetch-before-session 401 race).
      const { data: profile } = await supabase
        .from('users')
        .select('home_currency')
        .eq('id', uid)
        .single()
      const homeCurrency = (profile as { home_currency: string } | null)?.home_currency ?? 'USD'

      // Fetch expenses for the selected period + current week + current month budgets
      const [rawPeriod, rawWeek, budgets, monthExpenses, categories] = await Promise.all([
        supabase
          .from('expenses')
          .select('*')
          .gte('spent_on', from)
          .lt('spent_on', to)
          .order('spent_on', { ascending: false }),
        supabase
          .from('expenses')
          .select('*')
          .gte('spent_on', weekRange.from)
          .lt('spent_on', weekRange.to)
          .order('spent_on', { ascending: false }),
        fetchBudgets(),
        fetchCurrentMonthExpenses(now),
        fetchCategories(),
      ])

      // Build category map (id → name)
      const catMap = new Map<string, string>()
      for (const c of categories) {
        catMap.set(c.id, c.name)
      }

      // Convert to DashExpense (bigint amounts)
      const periodExpenses: DashExpense[] = (rawPeriod.data ?? []).map((e) => ({
        merchant: e.merchant,
        amount_minor: BigInt(e.amount_minor),
        currency: e.currency,
        spent_on: e.spent_on,
        category_id: e.category_id ?? null,
      }))
      const weekExpenses: DashExpense[] = (rawWeek.data ?? []).map((e) => ({
        merchant: e.merchant,
        amount_minor: BigInt(e.amount_minor),
        currency: e.currency,
        spent_on: e.spent_on,
        category_id: e.category_id ?? null,
      }))

      // Period aggregations
      const totals = periodTotals(periodExpenses, homeCurrency)
      const weekTotals = periodTotals(weekExpenses, homeCurrency)
      const byCategory = spendByCategory(periodExpenses, homeCurrency)
      const categoryCount = new Set(
        periodExpenses.filter((e) => e.category_id !== null).map((e) => e.category_id)
      ).size

      // Time series for AreaChart
      const timeSeries = spendOverTime(periodExpenses, homeCurrency, granularity, { from, to })
      const areaSeries = toAreaSeries(timeSeries)
      const axisLabels = toAxisLabels(timeSeries, granularity)

      // Recent transactions (latest 4)
      const recentRaw = (rawPeriod.data ?? []).slice(0, 4)
      const recentTxs = recentRaw.map((e, i) => ({
        id: String(i),
        merchant: e.merchant,
        category: e.category_id ? (catMap.get(e.category_id) ?? 'Uncategorised') : 'Uncategorised',
        date: (() => {
          const d = new Date(e.spent_on + 'T00:00:00')
          return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        })(),
        amount: '−' + formatMinor(BigInt(e.amount_minor), e.currency),
      }))

      // Budget gauge — home-currency only (mirrors web dashboard)
      const monthDashExpenses: DashExpense[] = monthExpenses.map((e) => ({
        merchant: e.merchant,
        amount_minor: BigInt(e.amount_minor),
        currency: e.currency,
        spent_on: e.spent_on,
        category_id: e.category_id ?? null,
      }))
      const homeBudgets = budgets.filter((b) => b.currency === homeCurrency)
      const totalBudgetMinor = homeBudgets.reduce((sum, b) => sum + BigInt(b.amount_minor), 0n)
      const totalSpentMinor = homeBudgets.reduce((sum, b) => {
        // Sum month expenses matching this budget's category/currency
        const matching = monthDashExpenses.filter((e) => {
          if (e.currency !== b.currency) return false
          if (b.category_id === null) return true
          return e.category_id === b.category_id
        })
        return sum + matching.reduce((s, e) => s + e.amount_minor, 0n)
      }, 0n)
      const hasBudgets = budgets.length > 0 && totalBudgetMinor > 0n
      const spentFraction = hasBudgets
        ? Math.min(Number(totalSpentMinor) / Number(totalBudgetMinor), 1)
        : 0
      const remainingFraction = hasBudgets ? Math.max(1 - spentFraction, 0) : 0
      const spentPct = hasBudgets ? Math.round(spentFraction * 100) : 0
      // Committed wedge: no V1 data source — 0 (placeholder, documented)
      const gaugeFractions: [number, number, number] = hasBudgets
        ? [Math.min(spentFraction, 0.9), 0, Math.min(remainingFraction, 0.9)]
        : [0, 0, 0]
      const gaugeLabels = {
        w1: `${spentPct}%`,
        w2: '0%',
        pill: `${100 - spentPct}%`,
      }
      const gaugeLegend: { label: string; swatch: 'accent' | 'white' | 'hatch' }[] = [
        { label: `Spent · ${hasBudgets ? formatMinor(totalSpentMinor, homeCurrency) : '—'}`, swatch: 'accent' },
        { label: 'Committed · —', swatch: 'white' },
        {
          label: `Remaining · ${hasBudgets ? formatMinor(totalBudgetMinor - totalSpentMinor, homeCurrency) : '—'}`,
          swatch: 'hatch',
        },
      ]

      // Top categories
      const topCategories = byCategory.slice(0, 5).map((c) => ({
        label: c.category_id ? (catMap.get(c.category_id) ?? 'Uncategorised') : 'Uncategorised',
        pct: c.pct,
      }))

      setData({
        periodTotalMinor: totals.homeTotalMinor,
        expenseCount: periodExpenses.length,
        weekTotalMinor: weekTotals.homeTotalMinor,
        areaSeries,
        axisLabels,
        recentTxs,
        hasBudgets,
        gaugeFractions,
        gaugeLabels,
        gaugeLegend,
        topCategories,
        categoryCount,
        homeCurrency,
      })
    } catch (err) {
      console.warn('[Home] load error:', err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    // Only fetch once the signed-in user id is resolved — prevents the
    // fetch-before-session-hydration 401 race on cold/SPA loads.
    if (userId) load(period, userId)
  }, [period, load, userId])

  const hasData = (data?.expenseCount ?? 0) > 0

  return (
    <View style={styles.screen}>
      {/* Header with real-user Avatar → /settings */}
      <HeaderBar
        greeting={`Hello ${firstName}! 👋`}
        user={headerUser}
      />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Period tabs ───────────────────────────────────────────────── */}
        <View style={styles.tabsRow}>
          <SegmentedTabs
            options={PERIOD_OPTIONS as unknown as { value: string; label: string }[]}
            value={period}
            onChange={(v) => setPeriod(v as PeriodKey)}
            variant="cream"
          />
        </View>

        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color={theme.ink} />
          </View>
        ) : (
          <>
            {/* ── Stat Tile — period total + count ─────────────────────── */}
            <View style={styles.section}>
              <StatTile
                left={{
                  value: data ? formatMinor(data.periodTotalMinor, data.homeCurrency) : '—',
                  label: 'Total Spend',
                }}
                right={{
                  value: String(data?.expenseCount ?? 0),
                  label: 'Expenses',
                }}
              />
            </View>

            {/* ── Surface cards — This Week + Categories ────────────────── */}
            <View style={styles.surfaceRow}>
              <View style={styles.surfaceCardWrap}>
                <SurfaceCard
                  tone="lime"
                  icon="calendar"
                  subtitle="This Week"
                  title={data ? formatMinor(data.weekTotalMinor, data.homeCurrency) : '—'}
                />
              </View>
              <View style={styles.surfaceCardWrap}>
                <SurfaceCard
                  tone="powder"
                  icon="layers"
                  subtitle="Categories"
                  title={String(data?.categoryCount ?? 0)}
                />
              </View>
            </View>

            {/* ── Area Chart — spend over time ──────────────────────────── */}
            <View style={styles.section}>
              <AreaChart
                value={data ? formatMinor(data.periodTotalMinor, data.homeCurrency) : '—'}
                title="Expense Overview"
                series={data?.areaSeries ?? { upper: [], lower: [] }}
                focusLabel={data ? formatMinor(data.periodTotalMinor, data.homeCurrency) : '—'}
                weekdays={data?.axisLabels}
              />
            </View>

            {/* ── Recent Transactions ───────────────────────────────────── */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent Transactions</Text>
                <TouchableOpacity onPress={() => router.push('/expenses')}>
                  <Text style={styles.seeAll}>See all</Text>
                </TouchableOpacity>
              </View>
              <View style={styles.txCard}>
                {hasData && data && data.recentTxs.length > 0 ? (
                  data.recentTxs.map((tx, idx) => (
                    <View
                      key={tx.id}
                      style={[
                        styles.txRow,
                        idx < data.recentTxs.length - 1 && styles.txRowBorder,
                      ]}
                    >
                      {/* Merchant icon circle */}
                      <View style={styles.txIcon}>
                        <Icon name="shopping-cart" size={18} color={theme.ink} />
                      </View>
                      <View style={styles.txMeta}>
                        <Text style={styles.txMerchant} numberOfLines={1}>{tx.merchant}</Text>
                        <Text style={styles.txCategory}>{tx.category}</Text>
                      </View>
                      <View style={styles.txRight}>
                        <AmountText style={styles.txAmount}>{tx.amount}</AmountText>
                        <Text style={styles.txDate}>{tx.date}</Text>
                      </View>
                    </View>
                  ))
                ) : (
                  <Text style={styles.emptyText}>
                    No expenses in this period.
                  </Text>
                )}
              </View>
            </View>

            {/* ── Budget Gauge ──────────────────────────────────────────── */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Budget Used</Text>
              {data?.hasBudgets ? (
                <SegmentedGauge
                  fractions={data.gaugeFractions}
                  labels={data.gaugeLabels}
                  legend={data.gaugeLegend}
                  title="This Month"
                />
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No budgets set yet.</Text>
                </View>
              )}
            </View>

            {/* ── Top Categories ────────────────────────────────────────── */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>Top Categories</Text>
              {data && data.topCategories.length > 0 ? (
                <CategoryBars items={data.topCategories} variant="powder" />
              ) : (
                <View style={styles.emptyCard}>
                  <Text style={styles.emptyText}>No category data yet.</Text>
                </View>
              )}
            </View>

            {/* ── AI Card — PLACEHOLDER ─────────────────────────────────── */}
            <View style={[styles.section, styles.aiCard]}>
              {/* Bot icon in lime-tinted circle */}
              <View style={styles.aiIconCircle}>
                <Icon name="bot" size={20} color={theme.accent} />
              </View>
              <Text style={styles.aiTitle}>Ask Sundae AI</Text>
              <Text style={styles.aiSubtitle}>
                Get AI-powered tips to cut overspending this month.
              </Text>
              <View style={styles.aiButtonWrap}>
                <Button
                  variant="accent"
                  onPress={() => router.push('/ai' as never)}
                >
                  Start a chat
                </Button>
              </View>
            </View>
          </>
        )}

        {/* Bottom padding for FAB + BottomNav clearance */}
        <View style={{ height: 140 }} />
      </ScrollView>

      {/* Floating capture button — above BottomNav */}
      <CaptureFab />

      {/* Bottom navigation — Home is active */}
      <BottomNav active="home" />
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
  },

  // Period tabs
  tabsRow: {
    marginBottom: 20,
    alignItems: 'flex-start',
  },

  // Loading
  loadingWrap: {
    paddingTop: 60,
    alignItems: 'center',
  },

  // Section spacing
  section: {
    marginBottom: 20,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  sectionTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 17,
    color: theme.ink,
    marginBottom: 12,
  },
  seeAll: {
    fontFamily: theme.font.semibold,
    fontSize: 14,
    color: theme.chartOlive,
    marginBottom: 12,
  },

  // Surface card row (2-up grid)
  surfaceRow: {
    flexDirection: 'row',
    gap: 14,
    marginBottom: 20,
  },
  surfaceCardWrap: {
    flex: 1,
  },

  // Transaction card
  txCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderColor: theme.border,
    overflow: 'hidden',
  },
  txRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 18,
    paddingVertical: 14,
    gap: 12,
  },
  txRowBorder: {
    borderBottomWidth: 1,
    borderBottomColor: theme.dividerRow,
  },
  txIcon: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: theme.cream,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  txMeta: {
    flex: 1,
    minWidth: 0,
  },
  txMerchant: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
  },
  txCategory: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.navIdle,
    marginTop: 2,
  },
  txRight: {
    alignItems: 'flex-end',
    flexShrink: 0,
  },
  txAmount: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
  },
  txDate: {
    fontFamily: theme.font.regular,
    fontSize: 12,
    color: theme.muted,
    marginTop: 2,
  },

  // Empty states
  emptyCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.border,
  },
  emptyText: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.muted,
    textAlign: 'center',
    padding: 16,
  },

  // AI card (dark / PLACEHOLDER)
  aiCard: {
    backgroundColor: theme.ink,
    borderRadius: 24,
    paddingVertical: 24,
    paddingHorizontal: 24,
  },
  aiIconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: theme.limeA15,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 14,
  },
  aiTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 17,
    color: theme.surface,
  },
  aiSubtitle: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.darkCardMuted,
    marginTop: 4,
    lineHeight: 20,
  },
  aiButtonWrap: {
    marginTop: 16,
  },
})
