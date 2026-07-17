/**
 * design-system.tsx — Reference gallery screen
 *
 * Renders every component built in Tasks 1–6 in section order matching
 * Expense Tally Design System/Expense Tally Design System.dc.html (MOBILE.dc.html).
 *
 * All data is local sample constants — no live queries.
 * Scaffolding uses only theme.* tokens (no raw hex).
 * Session-gate bypass: this route is added to the public list in _layout.tsx.
 *
 * Sections (matching MOBILE.dc.html order):
 *   1. Color palette swatches
 *   2. Typography samples
 *   3. Buttons (primary / secondary / accent / with icon)
 *   4. Icon buttons
 *   5. Segmented Tabs (plainRow + cream)
 *   6. Badges
 *   7. Avatars
 *   8. Legend dots
 *   9. Stat Tile
 *  10. Surface Cards
 *  11. List Rows
 *  12. Saved Card Rows
 *  13. Select Field
 *  14. Amount Field
 *  15. Search Field
 *  16. Toggle
 *  17. Bottom Nav
 *  18. Area Chart
 *  19. Bar Chart
 *  20. Segmented Gauge
 *  21. Comparison Bars
 *  22. Category Bars
 *  23. Success Modal trigger
 */

import React, { useState } from 'react'
import { SafeAreaView, ScrollView, View, Text, StyleSheet } from 'react-native'
import { theme } from '../lib/theme'

// UI primitives barrel
import {
  Icon,
  Button,
  IconButton,
  Badge,
  LegendDot,
  Avatar,
  SegmentedTabs,
  SelectField,
  AmountField,
  SearchField,
  Toggle,
  StatTile,
  SurfaceCard,
  ListRow,
  SavedCardRow,
} from '../components/ui'

// Charts
import { AreaChart } from '../components/charts/area-chart'
import { BarChart } from '../components/charts/bar-chart'
import { SegmentedGauge } from '../components/charts/segmented-gauge'
import { CategoryBars } from '../components/charts/category-bars'
import { ComparisonBars } from '../components/charts/comparison-bars'

// Navigation + modal
import { BottomNav } from '../components/bottom-nav'
import { SuccessModal } from '../components/success-modal'

// ── Section wrapper ────────────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  )
}

// ── Color swatch ──────────────────────────────────────────────────────────────

function Swatch({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.swatchItem}>
      <View style={[styles.swatchBox, { backgroundColor: color }]} />
      <Text style={styles.swatchLabel}>{label}</Text>
    </View>
  )
}

// ── Sample data constants ──────────────────────────────────────────────────────

// AreaChart — MOBILE.dc.html lines 450–474 sample values
const AREA_UPPER = [80, 60, 50, 40, 55, 35, 45]
const AREA_LOWER = [110, 95, 85, 75, 90, 70, 80]

// BarChart — MOBILE.dc.html lines 485–496 per-bar heights + active Grocery bar.
// Badges are vertically centered in each bar (per design direction).
const BAR_ITEMS = [
  { pct: 46, badge: '+6%', badgeTone: 'positive' as const },
  { pct: 74, badge: '+8%', badgeTone: 'alert' as const },
  { pct: 58, badge: '+7%', badgeTone: 'ink' as const },
  { pct: 52, badge: '+9%', badgeTone: 'ink' as const },
  { pct: 82, active: true, badge: '85%', label: 'Grocery' },
  { pct: 62, badge: '+5%', badgeTone: 'positive' as const },
  { pct: 50, badge: '+6%', badgeTone: 'positive' as const },
]

// SegmentedGauge — MOBILE.dc.html lines 502–551 sample values
const GAUGE_FRACTIONS: [number, number, number] = [0.45, 0.25, 0.30]
const GAUGE_LABELS = { w1: '45%', w2: '25%', pill: '+30%' }
const GAUGE_LEGEND = [
  { label: 'Spent', swatch: 'accent' as const },
  { label: 'Saved', swatch: 'white' as const },
  { label: 'Estimate', swatch: 'hatch' as const },
]

// CategoryBars — MOBILE.dc.html lines 554–567 sample values
const CATEGORY_ITEMS = [
  { label: 'Food & Dining', pct: 72 },
  { label: 'Transport', pct: 48 },
  { label: 'Entertainment', pct: 31 },
  { label: 'Shopping', pct: 58 },
  { label: 'Utilities', pct: 25 },
]

// ── Component ─────────────────────────────────────────────────────────────────

export default function DesignSystemScreen() {
  // Interactive state
  const [segTab, setSegTab] = useState('month')
  const [creamTab, setCreamTab] = useState('all')
  const [selectValue, setSelectValue] = useState('')
  const [searchText, setSearchText] = useState('')
  const [toggleOn, setToggleOn] = useState(true)
  const [modalVisible, setModalVisible] = useState(false)
  const [listSelected, setListSelected] = useState<'checking' | 'savings'>('checking')

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* ── Screen header ──────────────────────────────────────────────────── */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Design System</Text>
          <Text style={styles.headerSub}>Reference gallery · Phase 3a</Text>
        </View>

        {/* ── 1. Colors ─────────────────────────────────────────────────────── */}
        <Section title="Colors">
          <View style={styles.swatchGrid}>
            <Swatch color={theme.accent}      label="Lime" />
            <Swatch color={theme.powderBlue}  label="Powder" />
            <Swatch color={theme.cream}       label="Cream" />
            <Swatch color={theme.surface}     label="White" />
            <Swatch color={theme.bg}          label="Page BG" />
            <Swatch color={theme.ink}         label="Ink" />
            <Swatch color={theme.pill}        label="Charcoal" />
            <Swatch color={theme.positive}    label="Positive" />
            <Swatch color={theme.error}       label="Alert" />
            <Swatch color={theme.muted}       label="Muted" />
            <Swatch color={theme.border}      label="Border" />
            <Swatch color={theme.hatchGrey}   label="Hatch" />
            <Swatch color={theme.sealPale}    label="Seal Pale" />
            <Swatch color={theme.sealMid}     label="Seal Mid" />
            <Swatch color={theme.chartOlive}  label="Olive" />
          </View>
        </Section>

        {/* ── 2. Typography ────────────────────────────────────────────────── */}
        <Section title="Typography">
          <Text style={styles.typeDisplay}>Display · 36 / Bold</Text>
          <Text style={styles.typeHeading1}>Heading-01 · 28 / SemiBold</Text>
          <Text style={styles.typeHeading2}>Heading-02 · 24 / SemiBold</Text>
          <Text style={styles.typeHeading3}>Heading-03 · 20 / SemiBold</Text>
          <Text style={styles.typeBody}>Body · 15 / Regular — The quick brown fox</Text>
          <Text style={styles.typeBodyMedium}>Body Medium · 15 / Medium</Text>
          <Text style={styles.typeCaption}>Caption · 13 / Regular — small detail text</Text>
          <Text style={styles.typeMono}>Mono · JetBrains · 13 / Regular — 0123456789</Text>
        </Section>

        {/* ── 3. Buttons ───────────────────────────────────────────────────── */}
        <Section title="Buttons">
          <View style={styles.col}>
            <Button variant="primary" onPress={() => {}} fullWidth>
              Primary
            </Button>
            <Button variant="secondary" onPress={() => {}} fullWidth>
              Secondary
            </Button>
            <Button variant="accent" onPress={() => {}} fullWidth>
              Accent (Lime)
            </Button>
            <Button variant="primary" icon="plus" onPress={() => {}} fullWidth>
              With Icon
            </Button>
            <Button variant="primary" onPress={() => {}} disabled fullWidth>
              Disabled
            </Button>
          </View>
        </Section>

        {/* ── 4. Icon Buttons ──────────────────────────────────────────────── */}
        <Section title="Icon Buttons">
          <View style={styles.row}>
            <IconButton variant="lime"  icon="plus"    onPress={() => {}} accessibilityLabel="Add" />
            <IconButton variant="black" icon="x"       onPress={() => {}} accessibilityLabel="Close" />
            <IconButton variant="white" icon="search"  onPress={() => {}} accessibilityLabel="Search" />
            <IconButton variant="bell"  icon="bell"    onPress={() => {}} accessibilityLabel="Notifications" />
            <IconButton variant="more"  icon="ellipsis" onPress={() => {}} accessibilityLabel="More" />
          </View>
        </Section>

        {/* ── 5. Segmented Tabs ────────────────────────────────────────────── */}
        <Section title="Segmented Tabs">
          <Text style={styles.subLabel}>Plain row</Text>
          <SegmentedTabs
            variant="plainRow"
            options={[
              { value: 'week',  label: 'Week' },
              { value: 'month', label: 'Month' },
              { value: 'year',  label: 'Year' },
            ]}
            value={segTab}
            onChange={setSegTab}
          />
          <Text style={[styles.subLabel, { marginTop: 16 }]}>Cream</Text>
          <SegmentedTabs
            variant="cream"
            options={[
              { value: 'all',      label: 'All' },
              { value: 'income',   label: 'Income' },
              { value: 'expenses', label: 'Expenses' },
            ]}
            value={creamTab}
            onChange={setCreamTab}
          />
        </Section>

        {/* ── 6. Badges ────────────────────────────────────────────────────── */}
        <Section title="Badges">
          <View style={styles.row}>
            <Badge variant="positive">+12%</Badge>
            <Badge variant="alert">-5%</Badge>
            <Badge variant="black">$2,400</Badge>
            <Badge variant="tooltip">Tooltip</Badge>
            <Badge variant="tooltipPositive">Saved</Badge>
          </View>
        </Section>

        {/* ── 7. Avatars ───────────────────────────────────────────────────── */}
        <Section title="Avatars">
          <View style={styles.row}>
            <Avatar tone="lime"   size={56}>R</Avatar>
            <Avatar tone="powder" size={48}>AS</Avatar>
            <Avatar tone="black"  size={40}>JD</Avatar>
          </View>
        </Section>

        {/* ── 8. Legend Dots ───────────────────────────────────────────────── */}
        <Section title="Legend Dots">
          <View style={styles.col}>
            <LegendDot variant="lime">Spent this month</LegendDot>
            <LegendDot variant="powder">Last month</LegendDot>
            <LegendDot variant="hatch">Estimated</LegendDot>
          </View>
        </Section>

        {/* ── 9. Stat Tile ─────────────────────────────────────────────────── */}
        <Section title="Stat Tile">
          <StatTile
            left={{ value: '$4,280', label: 'Total spent' }}
            right={{ value: '$1,200', label: 'Saved' }}
            onPressArrow={() => {}}
          />
        </Section>

        {/* ── 10. Surface Cards ────────────────────────────────────────────── */}
        <Section title="Surface Cards">
          <View style={styles.cardGrid}>
            <View style={styles.cardGridItem}>
              <SurfaceCard tone="lime"   icon="wallet"             subtitle="Budget"   title="$3,500 / mo" />
            </View>
            <View style={styles.cardGridItem}>
              <SurfaceCard tone="powder" icon="chart-pie"          subtitle="Reports"  title="View trends" />
            </View>
            <View style={styles.cardGridItem}>
              <SurfaceCard tone="dark"   icon="circle-dollar-sign" subtitle="Savings"  title="$1,200" />
            </View>
          </View>
        </Section>

        {/* ── 11. List Rows (Account Selector) ─────────────────────────────── */}
        <Section title="List Rows">
          <View style={styles.col}>
            <ListRow
              selected={listSelected === 'checking'}
              leading={
                <View style={[styles.leadCircle, { backgroundColor: theme.limeA15 }]}>
                  <Icon name="wallet" size={20} color={theme.accent} />
                </View>
              }
              title="Chase Checking"
              subtitle="•••• •••• •••• 4242"
              onPress={() => setListSelected('checking')}
            />
            <ListRow
              selected={listSelected === 'savings'}
              leading={
                <View style={[styles.leadCircle, { backgroundColor: theme.blackA08 }]}>
                  <Icon name="piggy-bank" size={20} color={theme.ink} />
                </View>
              }
              title="Chase Savings"
              subtitle="•••• •••• •••• 8080"
              onPress={() => setListSelected('savings')}
            />
          </View>
        </Section>

        {/* ── 12. Saved Card Rows ──────────────────────────────────────────── */}
        <Section title="Saved Card Rows">
          <View style={styles.col}>
            <SavedCardRow
              brand="mastercard"
              masked="•••• •••• •••• 4242"
              selected
              onPress={() => {}}
            />
            <SavedCardRow
              brand="visa"
              masked="•••• •••• •••• 1234"
              selected={false}
              onPress={() => {}}
            />
          </View>
        </Section>

        {/* ── 13. Select Field ─────────────────────────────────────────────── */}
        <Section title="Select Field">
          <SelectField
            value={selectValue || undefined}
            placeholder="Select category…"
            onPress={() => setSelectValue(selectValue ? '' : 'Food & Dining')}
          />
        </Section>

        {/* ── 14. Amount Field ─────────────────────────────────────────────── */}
        <Section title="Amount Field">
          <View style={styles.col}>
            <AmountField value="$142.50" focused />
            <AmountField value="$0.00" focused={false} />
          </View>
        </Section>

        {/* ── 15. Search Field ─────────────────────────────────────────────── */}
        <Section title="Search Field">
          <SearchField
            value={searchText}
            onChangeText={setSearchText}
            placeholder="Search transactions"
          />
        </Section>

        {/* ── 16. Toggle ───────────────────────────────────────────────────── */}
        <Section title="Toggle">
          <View style={styles.row}>
            <Toggle value={toggleOn} onValueChange={setToggleOn} accessibilityLabel="Notifications" />
            <Toggle value={false}    onValueChange={() => {}}    accessibilityLabel="Dark mode" />
          </View>
        </Section>

        {/* ── 17. Bottom Nav ───────────────────────────────────────────────── */}
        <Section title="Bottom Nav">
          <Text style={styles.subLabel}>
            The real BottomNav is position:absolute — shown below in a relative container.
          </Text>
          <View style={styles.navPreviewWrap}>
            <BottomNav active="expenses" />
          </View>
        </Section>

        {/* ── 18. Area Chart ───────────────────────────────────────────────── */}
        <Section title="Area Chart">
          <AreaChart
            value="$4,280"
            title="Weekly Spending"
            series={{ upper: AREA_UPPER, lower: AREA_LOWER }}
            focusLabel="Wed · $640"
            focusIndex={3}
            weekdays={['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']}
          />
        </Section>

        {/* ── 19. Bar Chart ────────────────────────────────────────────────── */}
        <Section title="Bar Chart">
          <BarChart title="Categories Expenses" icon="hand-coins" bars={BAR_ITEMS} />
        </Section>

        {/* ── 20. Segmented Gauge ──────────────────────────────────────────── */}
        <Section title="Segmented Gauge">
          <SegmentedGauge
            fractions={GAUGE_FRACTIONS}
            labels={GAUGE_LABELS}
            legend={GAUGE_LEGEND}
            title="User Satisfaction"
            icon="user"
          />
        </Section>

        {/* ── 21. Comparison Bars ──────────────────────────────────────────── */}
        <Section title="Comparison Bars">
          <ComparisonBars
            beforeLabel="Before"
            beforePct={100}
            afterLabel="After"
            afterPct={70}
            statValue="30%"
            statCaption="Less spending"
            title="Reduce Spending"
            icon="piggy-bank"
          />
        </Section>

        {/* ── 22. Category Bars ────────────────────────────────────────────── */}
        <Section title="Category Bars">
          <CategoryBars items={CATEGORY_ITEMS} variant="powder" />
        </Section>

        {/* ── 23. Success Modal ────────────────────────────────────────────── */}
        <Section title="Success Modal">
          <Button variant="accent" onPress={() => setModalVisible(true)} fullWidth>
            Open Success Modal
          </Button>
          <SuccessModal
            visible={modalVisible}
            title="Expense Added!"
            body="Your expense has been saved and categorised successfully."
            onDone={() => setModalVisible(false)}
            onClose={() => setModalVisible(false)}
          />
        </Section>

        {/* Bottom spacer */}
        <View style={styles.bottomSpacer} />
      </ScrollView>
    </SafeAreaView>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 24,
  },

  // Header
  header: {
    marginBottom: 32,
  },
  headerTitle: {
    fontFamily: theme.font.bold,
    fontSize: 32,
    color: theme.ink,
    letterSpacing: -0.64,
  },
  headerSub: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.mutedDecorative,
    marginTop: 4,
  },

  // Section
  section: {
    marginBottom: 40,
  },
  sectionTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 11,
    color: theme.mutedDecorative,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    marginBottom: 16,
  },
  subLabel: {
    fontFamily: theme.font.regular,
    fontSize: 12,
    color: theme.mutedDecorative,
    marginBottom: 8,
  },

  // Layout helpers
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    alignItems: 'center',
  },
  col: {
    gap: 12,
  },

  // Color swatches
  swatchGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  swatchItem: {
    alignItems: 'center',
    gap: 4,
    width: 60,
  },
  swatchBox: {
    width: 44,
    height: 44,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.border,
  },
  swatchLabel: {
    fontFamily: theme.font.regular,
    fontSize: 10,
    color: theme.ink,
    textAlign: 'center',
  },

  // Typography
  typeDisplay: {
    fontFamily: theme.font.bold,
    fontSize: 36,
    color: theme.ink,
    letterSpacing: -0.72,
    marginBottom: 8,
  },
  typeHeading1: {
    fontFamily: theme.font.semibold,
    fontSize: 28,
    color: theme.ink,
    letterSpacing: -0.56,
    marginBottom: 8,
  },
  typeHeading2: {
    fontFamily: theme.font.semibold,
    fontSize: 24,
    color: theme.ink,
    letterSpacing: -0.48,
    marginBottom: 8,
  },
  typeHeading3: {
    fontFamily: theme.font.semibold,
    fontSize: 20,
    color: theme.ink,
    letterSpacing: -0.4,
    marginBottom: 8,
  },
  typeBody: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.ink,
    lineHeight: 22,
    marginBottom: 8,
  },
  typeBodyMedium: {
    fontFamily: theme.font.medium,
    fontSize: 15,
    color: theme.ink,
    lineHeight: 22,
    marginBottom: 8,
  },
  typeCaption: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.mutedDecorative,
    marginBottom: 8,
  },
  typeMono: {
    fontFamily: theme.font.mono,
    fontSize: 13,
    color: theme.ink,
    marginBottom: 8,
  },

  // Surface card 3-column grid
  cardGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  cardGridItem: {
    flex: 1,
  },

  // Leading circle for ListRow
  leadCircle: {
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
  },

  // BottomNav preview container (gives it a positioned ancestor)
  navPreviewWrap: {
    height: 100,
    backgroundColor: theme.bg,
    borderRadius: theme.radius.lg,
    position: 'relative',
    overflow: 'hidden',
  },

  bottomSpacer: {
    height: 48,
  },
})
