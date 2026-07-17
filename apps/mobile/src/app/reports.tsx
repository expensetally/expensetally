/**
 * /reports — Analytics preview screen (Phase 3c).
 *
 * ALL data is mock — no live queries, no Supabase calls.
 * Mirrors the web /reports page:
 *   - Segmented tabs (Overview / Analytics / Reports — static, "Overview" active)
 *   - Two SegmentedGauge blocks (User Satisfaction + Distribution)
 *   - CategoryBars (Top Categories, powder variant)
 *   - ComparisonBars (Reduce Spending)
 *
 * Token-only styling. No fontWeight anywhere — font weight encoded in fontFamily.
 */

import React, { useState } from 'react'
import { SafeAreaView, ScrollView, View, Text, StyleSheet } from 'react-native'
import { theme } from '../lib/theme'
import { BottomNav } from '../components/bottom-nav'
import { PreviewBanner } from '../components/preview-banner'
import { SegmentedTabs } from '../components/ui/segmented-tabs'
import { SegmentedGauge } from '../components/charts/segmented-gauge'
import { CategoryBars } from '../components/charts/category-bars'
import { ComparisonBars } from '../components/charts/comparison-bars'

// ---------------------------------------------------------------------------
// MOCK DATA — all data on this screen is sample data, never live
// ---------------------------------------------------------------------------

const MOCK_TABS = [
  { value: 'overview', label: 'Overview' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'reports', label: 'Reports' },
]

const MOCK_ACTIVE_TAB = 'overview'

/** User Satisfaction gauge — matches MOBILE.dc.html lines 515–524 */
const MOCK_SATISFACTION_FRACTIONS: [number, number, number] = [0.45, 0.25, 0.30]
const MOCK_SATISFACTION_LABELS = { w1: '45%', w2: '25%', pill: '30%' }
const MOCK_SATISFACTION_LEGEND = [
  { label: 'Highly Satisfied', swatch: 'accent' as const },
  { label: 'Average', swatch: 'white' as const },
  { label: 'Improvement', swatch: 'hatch' as const },
]

/** Distribution gauge — matches MOBILE.dc.html lines 538–547 */
const MOCK_DISTRIBUTION_FRACTIONS: [number, number, number] = [0.45, 0.25, 0.30]
const MOCK_DISTRIBUTION_LABELS = { w1: '45%', w2: '25%', pill: '30%' }
const MOCK_DISTRIBUTION_LEGEND = [
  { label: 'Expense Tracking', swatch: 'accent' as const },
  { label: 'Tracking Automation', swatch: 'white' as const },
  { label: 'Budget Set', swatch: 'hatch' as const },
]

/** Top Categories — matches WEB.dc.html lines 183–185 */
const MOCK_CATEGORY_ITEMS = [
  { label: 'Groceries', pct: 95 },
  { label: 'Entertainment', pct: 65 },
  { label: 'Transportation', pct: 20 },
]

/** Reduce Spending comparison — matches MOBILE.dc.html lines 562–565 */
const MOCK_COMPARISON = {
  beforePct: 60,
  afterPct: 30,
  statValue: '30%',
  statCaption: 'Reduce overspending',
}

// ---------------------------------------------------------------------------
// Screen
// ---------------------------------------------------------------------------

export default function ReportsScreen() {
  // Static active tab — no onChange handler dispatches any live query
  const [activeTab, setActiveTab] = useState(MOCK_ACTIVE_TAB)

  return (
    <SafeAreaView style={styles.safe}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.headerTitle}>Reports</Text>
        <PreviewBanner />
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Segmented tabs — visual only, no data fetch on change */}
        <View style={styles.tabsRow}>
          <SegmentedTabs
            options={MOCK_TABS}
            value={activeTab}
            onChange={setActiveTab}
            variant="cream"
          />
        </View>

        {/* User Satisfaction gauge */}
        <View style={styles.section}>
          <SegmentedGauge
            title="User Satisfaction"
            icon="user"
            fractions={MOCK_SATISFACTION_FRACTIONS}
            labels={MOCK_SATISFACTION_LABELS}
            legend={MOCK_SATISFACTION_LEGEND}
          />
        </View>

        {/* Distribution gauge (no title per spec) */}
        <View style={styles.section}>
          <SegmentedGauge
            fractions={MOCK_DISTRIBUTION_FRACTIONS}
            labels={MOCK_DISTRIBUTION_LABELS}
            legend={MOCK_DISTRIBUTION_LEGEND}
          />
        </View>

        {/* Top Categories */}
        <View style={styles.section}>
          <Text style={styles.sectionLabel}>Top Categories</Text>
          <CategoryBars items={MOCK_CATEGORY_ITEMS} variant="powder" />
        </View>

        {/* Reduce Spending comparison */}
        <View style={styles.section}>
          <ComparisonBars
            beforePct={MOCK_COMPARISON.beforePct}
            afterPct={MOCK_COMPARISON.afterPct}
            statValue={MOCK_COMPARISON.statValue}
            statCaption={MOCK_COMPARISON.statCaption}
            title="Reduce Spending"
            icon="piggy-bank"
          />
        </View>

        {/* Bottom clearance for absolute BottomNav */}
        <View style={styles.bottomPad} />
      </ScrollView>

      <BottomNav active="reports" />
    </SafeAreaView>
  )
}

// ---------------------------------------------------------------------------
// Styles — token-only, no raw hex / rgba, no fontWeight
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 16,
    paddingBottom: 8,
    paddingHorizontal: 20,
    gap: 12,
    backgroundColor: theme.bg,
  },
  headerTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 28,
    color: theme.ink,
    flex: 1,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 32,
  },
  tabsRow: {
    marginBottom: 24,
    alignItems: 'flex-start',
  },
  section: {
    marginBottom: 20,
  },
  sectionLabel: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
    color: theme.ink,
    marginBottom: 12,
  },
  // Extra space so content isn't hidden behind the absolute BottomNav (56+32 bottom offset = ~120px)
  bottomPad: {
    height: 120,
  },
})
