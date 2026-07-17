/**
 * /expenses — Expenses list screen.
 *
 * Features:
 *   - Month-total header (home_currency; "+ N in other currencies" when present)
 *   - Date-section grouping: Today / Yesterday / absolute (desc)
 *   - Row: category dot (stable hash) + merchant + category name, right-aligned amount
 *   - Badges: Needs review (lime), Processing (ghost rows), Failed (tappable → /review/[id])
 *   - Pull-to-refresh; client-side merchant search
 *   - Empty state with "Open camera" CTA → /capture
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  FlatList,
  RefreshControl,
  ActivityIndicator,
} from 'react-native'
import { useRouter } from 'expo-router'
import { formatMinor, addMinor } from '@expense-tally/core'
import type { Expense, Category, Receipt } from '@expense-tally/core'
import { supabase } from '../../lib/supabase'
import { theme } from '../../lib/theme'
import { BottomNav } from '../../components/bottom-nav'
import { SearchField, Button, AmountText } from '../../components/ui'

// ── Category dot colour palette ───────────────────────────────────────────────
// 8 stable hues derived from theme tokens; same name always maps to same colour.

const DOT_PALETTE: string[] = [
  theme.accent,       // lime
  theme.accentDeep,   // lime-deep
  theme.info,         // pastel blue
  theme.warn,         // warm amber
  theme.positive,     // teal-green
  theme.powderBlue,   // powder blue
  theme.muted,        // muted grey
  theme.chartOlive,   // olive
]

function categoryDotColor(name: string): string {
  let hash = 0
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) >>> 0
  }
  return DOT_PALETTE[hash % DOT_PALETTE.length]
}

// ── Date section helpers ───────────────────────────────────────────────────────

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function yesterdayISO(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toISOString().slice(0, 10)
}

function formatSectionDate(iso: string): string {
  const today = todayISO()
  const yesterday = yesterdayISO()
  if (iso === today) return 'Today'
  if (iso === yesterday) return 'Yesterday'
  // absolute: e.g. "Jul 13, 2026"
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

function currentMonthRange(): { from: string; to: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate()
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${String(lastDay).padStart(2, '0')}`,
  }
}

// ── List item types ───────────────────────────────────────────────────────────

type ExpenseRow = {
  kind: 'expense'
  expense: Expense
  categoryName: string
}

type ProcessingRow = {
  kind: 'processing'
  receiptId: string
}

type FailedRow = {
  kind: 'failed'
  receiptId: string
}

type SectionHeader = {
  kind: 'header'
  date: string
  label: string
}

type ListItem = ExpenseRow | ProcessingRow | FailedRow | SectionHeader

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ExpensesScreen() {
  const router = useRouter()

  const [expenses, setExpenses] = useState<Expense[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [processingReceipts, setProcessingReceipts] = useState<Receipt[]>([])
  const [failedReceipts, setFailedReceipts] = useState<Receipt[]>([])
  const [homeCurrency, setHomeCurrency] = useState('USD')
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  // Category map: id → Category
  const categoryMap = useMemo(() => {
    const m = new Map<string, Category>()
    for (const c of categories) m.set(c.id, c)
    return m
  }, [categories])

  // ── Data fetch ─────────────────────────────────────────────────────────────

  const fetchData = useCallback(async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) return

    const [
      { data: expData },
      { data: catData },
      { data: userData },
      { data: receiptData },
    ] = await Promise.all([
      supabase
        .from('expenses')
        .select('*')
        .eq('user_id', user.id)
        .order('spent_on', { ascending: false })
        .order('created_at', { ascending: false }),
      supabase
        .from('categories')
        .select('*')
        .eq('user_id', user.id)
        .is('archived_at', null),
      supabase
        .from('users')
        .select('home_currency')
        .eq('id', user.id)
        .single(),
      // Fetch all receipts that are pending/processing or failed
      supabase
        .from('receipts')
        .select('*')
        .eq('user_id', user.id)
        .in('extraction_status', ['pending', 'processing', 'failed']),
    ])

    if (expData) setExpenses(expData)
    if (catData) setCategories(catData)
    if (userData?.home_currency) setHomeCurrency(userData.home_currency)

    if (receiptData && expData) {
      // IDs of receipts that already have an expense
      const referencedReceiptIds = new Set(
        expData.map((e) => e.receipt_id).filter(Boolean)
      )

      const unlinkedProcessing = receiptData.filter(
        (r) =>
          (r.extraction_status === 'pending' || r.extraction_status === 'processing') &&
          !referencedReceiptIds.has(r.id)
      )
      const unlinkedFailed = receiptData.filter(
        (r) =>
          r.extraction_status === 'failed' &&
          !referencedReceiptIds.has(r.id)
      )

      setProcessingReceipts(unlinkedProcessing)
      setFailedReceipts(unlinkedFailed)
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

  // ── Month total ────────────────────────────────────────────────────────────

  const monthTotals = useMemo(() => {
    const { from, to } = currentMonthRange()
    const homeTotals: bigint[] = []
    const foreignCurrencies = new Set<string>()

    for (const e of expenses) {
      if (e.spent_on >= from && e.spent_on <= to) {
        if (e.currency === homeCurrency) {
          homeTotals.push(BigInt(e.amount_minor))
        } else {
          foreignCurrencies.add(e.currency)
        }
      }
    }

    const homeTotal = addMinor(...homeTotals)
    const foreignCount = foreignCurrencies.size

    return { homeTotal, foreignCount }
  }, [expenses, homeCurrency])

  // ── Filtered expenses ──────────────────────────────────────────────────────

  const filteredExpenses = useMemo(() => {
    if (!search.trim()) return expenses
    const q = search.trim().toLowerCase()
    return expenses.filter((e) => e.merchant.toLowerCase().includes(q))
  }, [expenses, search])

  // ── Build list items with section headers ──────────────────────────────────

  const listItems = useMemo((): ListItem[] => {
    const items: ListItem[] = []

    // Ghost rows: processing receipts (at top, no date grouping)
    for (const r of processingReceipts) {
      items.push({ kind: 'processing', receiptId: r.id })
    }

    // Failed receipt rows (at top, tappable)
    for (const r of failedReceipts) {
      items.push({ kind: 'failed', receiptId: r.id })
    }

    // Expense rows grouped by date
    let lastDate = ''
    for (const e of filteredExpenses) {
      const date = e.spent_on
      if (date !== lastDate) {
        items.push({ kind: 'header', date, label: formatSectionDate(date) })
        lastDate = date
      }
      const cat = e.category_id ? categoryMap.get(e.category_id) : undefined
      items.push({
        kind: 'expense',
        expense: e,
        categoryName: cat?.name ?? 'Uncategorized',
      })
    }

    return items
  }, [filteredExpenses, processingReceipts, failedReceipts, categoryMap])

  // ── Render items ───────────────────────────────────────────────────────────

  const renderItem = useCallback(
    ({ item }: { item: ListItem }) => {
      if (item.kind === 'header') {
        return (
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionHeaderText}>{item.label}</Text>
          </View>
        )
      }

      if (item.kind === 'processing') {
        return (
          <View style={[styles.row, styles.ghostRow]} accessibilityLabel="Processing receipt">
            {/* Category dot placeholder */}
            <View style={[styles.dot, { backgroundColor: theme.muted, opacity: 0.3 }]} />
            <View style={styles.rowMid}>
              <Text style={[styles.merchant, { color: theme.muted }]}>Processing receipt…</Text>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, styles.badgeProcessing]}>
                  <Text style={styles.badgeProcessingText}>Processing</Text>
                </View>
              </View>
            </View>
            <ActivityIndicator size="small" color={theme.muted} />
          </View>
        )
      }

      if (item.kind === 'failed') {
        return (
          <Pressable
            style={styles.row}
            onPress={() => router.push(`/review/${item.receiptId}`)}
            accessibilityRole="button"
            accessibilityLabel="Failed receipt — tap to review"
          >
            {/* Category dot in error colour */}
            <View style={[styles.dot, { backgroundColor: theme.error }]} />
            <View style={styles.rowMid}>
              <Text style={styles.merchant}>Receipt scan failed</Text>
              <View style={styles.badgeRow}>
                <View style={[styles.badge, styles.badgeFailed]}>
                  <Text style={styles.badgeFailedText}>Failed</Text>
                </View>
              </View>
            </View>
            <Text style={styles.chevron}>›</Text>
          </Pressable>
        )
      }

      // expense row
      const { expense: e, categoryName } = item
      const dotColor = categoryDotColor(categoryName)
      const amountStr = formatMinor(BigInt(e.amount_minor), e.currency)

      return (
        <Pressable
          style={styles.row}
          onPress={() => router.push(`/expenses/${e.id}`)}
          accessibilityRole="button"
          accessibilityLabel={`${e.merchant}, ${amountStr}`}
        >
          <View style={[styles.dot, { backgroundColor: dotColor }]} />
          <View style={styles.rowMid}>
            <Text style={styles.merchant} numberOfLines={1}>
              {e.merchant || '(no merchant)'}
            </Text>
            <View style={styles.badgeRow}>
              <Text style={styles.categoryLabel}>{categoryName}</Text>
              {e.needs_review && (
                <View style={[styles.badge, styles.badgeReview]}>
                  <Text style={styles.badgeReviewText}>Needs review</Text>
                </View>
              )}
            </View>
          </View>
          <AmountText style={styles.amount}>{amountStr}</AmountText>
        </Pressable>
      )
    },
    [router]
  )

  const keyExtractor = useCallback((item: ListItem, index: number): string => {
    if (item.kind === 'header') return `header-${item.date}`
    if (item.kind === 'processing') return `proc-${item.receiptId}`
    if (item.kind === 'failed') return `failed-${item.receiptId}`
    return `exp-${item.expense.id}`
  }, [])

  // ── Empty state ────────────────────────────────────────────────────────────

  if (!loading && expenses.length === 0 && processingReceipts.length === 0 && failedReceipts.length === 0) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Expenses</Text>
        </View>
        <View style={styles.emptyWrap}>
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No expenses yet.</Text>
            <Text style={styles.emptyBody}>Snap your first receipt.</Text>
            <Button
              variant="primary"
              onPress={() => router.push('/capture')}
              accessibilityLabel="Open camera"
            >
              Open camera
            </Button>
          </View>
        </View>
        <BottomNav active="expenses" />
      </View>
    )
  }

  // ── Month total header ─────────────────────────────────────────────────────

  const ListHeader = (
    <View style={styles.listHeaderWrap}>
      {/* Month total card */}
      <View style={styles.totalCard}>
        <Text style={styles.totalLabel}>This month</Text>
        <AmountText style={styles.totalAmount}>
          {formatMinor(monthTotals.homeTotal, homeCurrency)}
        </AmountText>
        {monthTotals.foreignCount > 0 && (
          <Text style={styles.totalForeign}>
            + {monthTotals.foreignCount} in other {monthTotals.foreignCount === 1 ? 'currency' : 'currencies'}
          </Text>
        )}
      </View>

      {/* Search field */}
      <View style={styles.searchRow}>
        <SearchField
          value={search}
          onChangeText={setSearch}
          placeholder="Search merchants…"
        />
      </View>
    </View>
  )

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Expenses</Text>
      </View>

      {loading ? (
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.muted} />
        </View>
      ) : (
        <FlatList
          data={listItems}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          ListHeaderComponent={ListHeader}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={theme.muted}
            />
          }
        />
      )}

      <BottomNav active="expenses" />
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
    paddingBottom: 120, // bottom nav clearance
  },

  header: {
    paddingTop: 56,
    paddingBottom: 8,
    paddingHorizontal: 20,
    backgroundColor: theme.bg,
  },
  headerTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 28,
    color: theme.ink,
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },

  listHeaderWrap: {
    gap: 8,
  },

  // Total card — white surface, card radius, L2 shadow
  totalCard: {
    marginHorizontal: 20,
    marginTop: 12,
    marginBottom: 4,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 20,
    // L2 shadow
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  totalLabel: {
    fontFamily: theme.font.medium,
    fontSize: 13,
    color: theme.mutedDecorative,
    marginBottom: 4,
  },
  totalAmount: {
    fontFamily: theme.font.semibold,
    fontSize: 28,
    color: theme.ink,
    letterSpacing: -0.3,
  },
  totalForeign: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.muted,
    marginTop: 4,
  },

  // Search
  searchRow: {
    marginHorizontal: 20,
    marginVertical: 4,
  },

  // List
  listContent: {
    paddingBottom: 32,
  },

  // Section header
  sectionHeader: {
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 6,
  },
  sectionHeaderText: {
    fontFamily: theme.font.medium,
    fontSize: 13,
    color: theme.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Row
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.dividerRow,
    minHeight: 64,
    backgroundColor: theme.bg,
    gap: 12,
  },
  ghostRow: {
    opacity: 0.6,
  },

  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    flexShrink: 0,
  },

  rowMid: {
    flex: 1,
    gap: 4,
  },

  merchant: {
    fontFamily: theme.font.medium,
    fontSize: 15,
    color: theme.ink,
  },

  badgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexWrap: 'wrap',
  },

  categoryLabel: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.muted,
  },

  // Badge base
  badge: {
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  // Needs review badge — lime bg, ink text
  badgeReview: {
    backgroundColor: theme.accent,
  },
  badgeReviewText: {
    fontFamily: theme.font.semibold,
    fontSize: 11,
    color: theme.ink,
  },

  // Processing badge — muted overlay
  badgeProcessing: {
    backgroundColor: theme.blackA08,
  },
  badgeProcessingText: {
    fontFamily: theme.font.semibold,
    fontSize: 11,
    color: theme.muted,
  },

  // Failed badge — alert overlay + deep text
  badgeFailed: {
    backgroundColor: theme.alertA10,
  },
  badgeFailedText: {
    fontFamily: theme.font.semibold,
    fontSize: 11,
    color: theme.errorDeep,
  },

  amount: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
    flexShrink: 0,
  },

  chevron: {
    fontFamily: theme.font.regular,
    fontSize: 20,
    color: theme.muted,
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
    // L2 shadow
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  emptyTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 20,
    color: theme.ink,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptyBody: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.muted,
    marginBottom: 24,
    textAlign: 'center',
  },
})
