/**
 * /budgets — Budgets screen.
 *
 * Features:
 *   - Stat card: total budget in home_currency + budget count
 *   - Per-budget row: name (category or "Overall"), colored progress bar, right-aligned
 *     "$X left" / "$X over", "$spent of $limit" beneath
 *   - Threshold coloring: under = accentDeep (lime), approaching = warn (amber), over = error (red)
 *   - Pull-to-refresh
 *   - Empty state with "New budget" pill
 *   - "New budget" pill → BudgetSheet (create); row tap → BudgetSheet (edit + delete)
 *   - BottomNav active="budgets"
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
} from 'react-native'
import {
  budgetProgress,
  formatMinor,
  addMinor,
} from '@expense-tally/core'
import type { Budget, Category, Expense } from '@expense-tally/core'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'
import { BottomNav } from '../components/bottom-nav'
import { BudgetSheet } from '../components/budget-sheet'
import { AmountText } from '../components/ui/amount-text'
import { fetchBudgets, fetchCurrentMonthExpenses } from '../lib/budgets'
import { fetchCategories } from '../lib/categories'

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Pick a progress bar color for the budget state. */
function progressColor(state: 'under' | 'approaching' | 'over'): string {
  if (state === 'over') return theme.error
  if (state === 'approaching') return theme.warn
  return theme.accentDeep
}

/** Clamp progress bar fill to [0, 1]. */
function clampedFill(pct: number): number {
  return Math.min(1, Math.max(0, pct / 100))
}

// ── Budget row ────────────────────────────────────────────────────────────────

interface BudgetRowProps {
  budget: Budget
  expenses: Expense[]
  categoryName: string
  onPress: () => void
}

function BudgetRow({ budget, expenses, categoryName, onPress }: BudgetRowProps) {
  const progress = useMemo(
    () => budgetProgress(
      // budgetProgress expects BudgetLike with amount_minor: bigint
      { ...budget, amount_minor: BigInt(budget.amount_minor) },
      expenses.map((e) => ({
        category_id: e.category_id,
        amount_minor: BigInt(e.amount_minor),
        currency: e.currency,
        spent_on: e.spent_on,
      }))
    ),
    [budget, expenses]
  )

  const barColor = progressColor(progress.state)
  const fill = clampedFill(progress.pct)

  const spentStr = formatMinor(progress.spentMinor, budget.currency)
  const limitStr = formatMinor(progress.limitMinor, budget.currency)
  const remainingAbs = progress.remainingMinor < 0n
    ? progress.remainingMinor * -1n
    : progress.remainingMinor
  const remainingStr = formatMinor(remainingAbs, budget.currency)

  const rightLabel =
    progress.state === 'over'
      ? `${remainingStr} over`
      : `${remainingStr} left`

  const rightColor =
    progress.state === 'over'
      ? theme.error
      : progress.state === 'approaching'
      ? theme.warn
      : theme.ink

  return (
    <Pressable
      style={styles.budgetRow}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${categoryName} budget. ${spentStr} spent of ${limitStr}. ${rightLabel}.`}
    >
      <View style={styles.budgetRowTop}>
        <Text style={styles.budgetName} numberOfLines={1}>
          {categoryName}
        </Text>
        <AmountText style={[styles.budgetRight, { color: rightColor }]}>{rightLabel}</AmountText>
      </View>

      {/* Progress bar */}
      <View
        style={styles.progressTrack}
        accessibilityLabel={`${spentStr} spent of ${limitStr}`}
        accessibilityRole="progressbar"
      >
        <View
          style={[
            styles.progressFill,
            { width: `${fill * 100}%` as unknown as number, backgroundColor: barColor },
          ]}
        />
      </View>

      <AmountText style={styles.budgetSubline}>
        {`${spentStr} of ${limitStr}`}
      </AmountText>
    </Pressable>
  )
}

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function BudgetsScreen() {
  const [budgets, setBudgets] = useState<Budget[]>([])
  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [homeCurrency, setHomeCurrency] = useState('USD')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Sheet state
  const [sheetVisible, setSheetVisible] = useState(false)
  const [editBudget, setEditBudget] = useState<Budget | null>(null)

  // ── Data fetch ──────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    const [budgetData, expenseData, catData, { data: userData }] = await Promise.all([
      fetchBudgets(),
      fetchCurrentMonthExpenses(new Date()),
      fetchCategories(),
      supabase.from('users').select('home_currency').single(),
    ])

    // Sort budgets: overall first, then by category name (case-insensitive)
    const catMap = new Map<string, string>()
    for (const c of catData) catMap.set(c.id, c.name)
    const sortedBudgets = [...budgetData].sort((a, b) => {
      if (a.category_id === null && b.category_id !== null) return -1
      if (a.category_id !== null && b.category_id === null) return 1
      if (a.category_id === null && b.category_id === null) return 0 // both null
      const nameA = catMap.get(a.category_id || '') ?? ''
      const nameB = catMap.get(b.category_id || '') ?? ''
      return nameA.localeCompare(nameB, undefined, { sensitivity: 'base' })
    })

    setBudgets(sortedBudgets)
    setExpenses(expenseData)
    setCategories(catData)
    if (userData?.home_currency) {
      setHomeCurrency(userData.home_currency)
    }
  }, [])

  useEffect(() => {
    setLoading(true)
    fetchData().finally(() => setLoading(false))
  }, [fetchData])

  const onRefresh = useCallback(async () => {
    setRefreshing(true)
    await fetchData()
    setRefreshing(false)
  }, [fetchData])

  // ── Category map ────────────────────────────────────────────────────────

  const categoryMap = useMemo(() => {
    const m = new Map<string, Category>()
    for (const c of categories) m.set(c.id, c)
    return m
  }, [categories])

  // ── Stat card totals ────────────────────────────────────────────────────
  // Sum budgets that match home_currency for the "total budget" card.

  const statCard = useMemo(() => {
    const homeBudgets = budgets.filter((b) => b.currency === homeCurrency)
    const totalMinor = addMinor(...homeBudgets.map((b) => BigInt(b.amount_minor)))
    return {
      totalStr: formatMinor(totalMinor, homeCurrency),
      count: budgets.length,
    }
  }, [budgets, homeCurrency])

  // ── Sheet handlers ──────────────────────────────────────────────────────

  function openCreate() {
    setEditBudget(null)
    setSheetVisible(true)
  }

  function openEdit(budget: Budget) {
    setEditBudget(budget)
    setSheetVisible(true)
  }

  function handleSheetClose() {
    setSheetVisible(false)
    setEditBudget(null)
  }

  function handleSaved() {
    fetchData().catch(() => {})
  }

  function handleDeleted() {
    fetchData().catch(() => {})
  }

  // ── Empty state ─────────────────────────────────────────────────────────

  if (!loading && budgets.length === 0) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Budgets</Text>
        </View>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No budgets yet.</Text>
            <Text style={styles.emptyBody}>
              Set a monthly limit and track it here.
            </Text>
            <Pressable
              style={styles.emptyBtn}
              onPress={openCreate}
              accessibilityRole="button"
              accessibilityLabel="New budget"
            >
              <Text style={styles.emptyBtnText}>New budget</Text>
            </Pressable>
          </View>
        </View>
        <BottomNav active="budgets" />

        <BudgetSheet
          visible={sheetVisible}
          onClose={handleSheetClose}
          budget={editBudget}
          categories={categories}
          homeCurrency={homeCurrency}
          onSaved={handleSaved}
          onDeleted={handleDeleted}
        />
      </View>
    )
  }

  // ── Main render ─────────────────────────────────────────────────────────

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Budgets</Text>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.muted} />
        </View>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.muted}
            />
          }
        >
          {/* Stat card */}
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Total budgeted this month</Text>
            <AmountText style={styles.statAmount}>{statCard.totalStr}</AmountText>
            <Text style={styles.statCount}>
              {statCard.count} {statCard.count === 1 ? 'budget' : 'budgets'}
            </Text>
          </View>

          {/* Budget rows */}
          <View style={styles.budgetList}>
            {budgets.map((budget) => {
              const catName =
                budget.category_id === null
                  ? 'Overall'
                  : (categoryMap.get(budget.category_id)?.name ?? 'Unknown category')

              return (
                <BudgetRow
                  key={budget.id}
                  budget={budget}
                  expenses={expenses}
                  categoryName={catName}
                  onPress={() => openEdit(budget)}
                />
              )
            })}
          </View>

          {/* New budget pill */}
          <View style={styles.newBudgetRow}>
            <Pressable
              style={styles.newBudgetPill}
              onPress={openCreate}
              accessibilityRole="button"
              accessibilityLabel="New budget"
            >
              <Text style={styles.newBudgetPillText}>+ New budget</Text>
            </Pressable>
          </View>

          <View style={{ height: 120 }} />
        </ScrollView>
      )}

      <BottomNav active="budgets" />

      <BudgetSheet
        visible={sheetVisible}
        onClose={handleSheetClose}
        budget={editBudget}
        categories={categories}
        homeCurrency={homeCurrency}
        onSaved={handleSaved}
        onDeleted={handleDeleted}
      />
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingBottom: 120,
  },

  header: {
    paddingTop: 56,
    paddingBottom: 8,
    paddingHorizontal: 20,
    backgroundColor: theme.bg,
  },
  headerTitle: {
    fontSize: 28,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  // Stat card
  statCard: {
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 20,
  },
  statLabel: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.muted,
    marginBottom: 4,
  },
  statAmount: {
    fontSize: 28,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },
  statCount: {
    fontSize: 13,
    color: theme.muted,
    marginTop: 4,
  },

  // Budget list
  budgetList: {
    marginHorizontal: 20,
    marginTop: 12,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    overflow: 'hidden',
  },

  // Budget row
  budgetRow: {
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.blackA08,
    minHeight: 80,
  },
  budgetRowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  budgetName: {
    fontSize: 15,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    flex: 1,
    marginRight: 8,
  },
  budgetRight: {
    fontSize: 14,
    fontFamily: theme.font.semibold,
    flexShrink: 0,
  },

  // Progress bar
  progressTrack: {
    height: 6,
    backgroundColor: theme.blackA08,
    borderRadius: 3,
    marginBottom: 6,
    overflow: 'hidden',
  },
  progressFill: {
    height: 6,
    borderRadius: 3,
  },

  budgetSubline: {
    fontSize: 13,
    color: theme.muted,
  },

  // New budget pill
  newBudgetRow: {
    marginHorizontal: 20,
    marginTop: 16,
    alignItems: 'center',
  },
  newBudgetPill: {
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 14,
    paddingHorizontal: 32,
    minHeight: 52,
    justifyContent: 'center',
    alignItems: 'center',
  },
  newBudgetPillText: {
    color: theme.surface,
    fontSize: 15,
    fontFamily: theme.font.medium,
  },

  // Empty state
  emptyWrap: {
    flex: 1,
    justifyContent: 'center',
    padding: 24,
  },
  emptyCard: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 28,
    alignItems: 'center',
  },
  emptyTitle: {
    fontSize: 20,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 15,
    color: theme.muted,
    marginBottom: 24,
    textAlign: 'center',
  },
  emptyBtn: {
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 16,
    paddingHorizontal: 32,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
  },
  emptyBtnText: {
    color: theme.surface,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },
})
