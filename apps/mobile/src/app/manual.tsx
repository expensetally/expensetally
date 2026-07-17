/**
 * Manual Entry screen — /manual
 *
 * Amount-first UX: large amount display + custom numpad grid (design-system
 * pill keys), then merchant, date (Today/Yesterday/Pick), category sheet,
 * and a collapsed "More" section (currency, notes).
 *
 * Save inserts { origin: 'manual', receipt_id: null, transaction_id: null }
 * → success sheet → router.replace('/').
 */

import { useState, useEffect, useMemo, useCallback } from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native'
import { useRouter } from 'expo-router'
import {
  parseAmountToMinor,
  expenseInsertSchema,
  MoneyParseError,
} from '@expense-tally/core'
import type { Category } from '@expense-tally/core'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'
import { CategorySheet } from '../components/category-sheet'
import { SuccessModal } from '../components/success-modal'
import { fetchCategories, recentCategoryIds } from '../lib/categories'

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function yesterdayISO(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toISOString().slice(0, 10)
}

// ── Date Chips (mirrored from review screen) ──────────────────────────────────

type DateChip = 'today' | 'yesterday' | 'pick'

interface DatePickerProps {
  value: string // YYYY-MM-DD
  onChange: (date: string) => void
}

function DatePicker({ value, onChange }: DatePickerProps) {
  const today = todayISO()
  const yesterday = yesterdayISO()

  const activeChip: DateChip =
    value === today ? 'today' : value === yesterday ? 'yesterday' : 'pick'

  const [showManual, setShowManual] = useState(activeChip === 'pick')
  const [manualText, setManualText] = useState(activeChip === 'pick' ? value : '')

  function selectChip(chip: DateChip) {
    if (chip === 'today') {
      onChange(today)
      setShowManual(false)
    } else if (chip === 'yesterday') {
      onChange(yesterday)
      setShowManual(false)
    } else {
      setShowManual(true)
    }
  }

  function handleManualChange(text: string) {
    setManualText(text)
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      onChange(text)
    }
  }

  return (
    <View style={dp.container}>
      <View style={dp.chipRow}>
        {(['today', 'yesterday', 'pick'] as DateChip[]).map((chip) => {
          const actuallyActive = chip === 'pick' ? showManual : activeChip === chip
          return (
            <Pressable
              key={chip}
              style={[dp.chip, actuallyActive && dp.chipActive]}
              onPress={() => selectChip(chip)}
              accessibilityRole="button"
              accessibilityLabel={
                chip === 'pick'
                  ? 'Pick a date'
                  : chip.charAt(0).toUpperCase() + chip.slice(1)
              }
              accessibilityState={{ selected: actuallyActive }}
            >
              <Text style={[dp.chipText, actuallyActive && dp.chipTextActive]}>
                {chip === 'today' ? 'Today' : chip === 'yesterday' ? 'Yesterday' : 'Pick'}
              </Text>
            </Pressable>
          )
        })}
      </View>
      {showManual && (
        <TextInput
          style={dp.manualInput}
          value={manualText}
          onChangeText={handleManualChange}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          accessibilityLabel="Date (YYYY-MM-DD)"
        />
      )}
    </View>
  )
}

const dp = StyleSheet.create({
  container: { gap: 8 },
  chipRow: { flexDirection: 'row', gap: 8 },
  chip: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.border,
    minHeight: 40,
    justifyContent: 'center',
  },
  chipActive: {
    backgroundColor: theme.pill,
    borderColor: theme.pill,
  },
  chipText: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.ink,
  },
  chipTextActive: {
    color: theme.surface,
  },
  manualInput: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.blackA14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 48,
  },
})

// ── Custom Numpad ─────────────────────────────────────────────────────────────

type NumpadKey =
  | '1' | '2' | '3'
  | '4' | '5' | '6'
  | '7' | '8' | '9'
  | '.' | '0' | 'back'

const NUMPAD_KEYS: NumpadKey[] = [
  '1', '2', '3',
  '4', '5', '6',
  '7', '8', '9',
  '.', '0', 'back',
]

interface NumpadProps {
  onKey: (key: NumpadKey) => void
}

function Numpad({ onKey }: NumpadProps) {
  return (
    <View style={np.grid}>
      {NUMPAD_KEYS.map((key) => (
        <Pressable
          key={key}
          style={({ pressed }) => [np.key, pressed && np.keyPressed]}
          onPress={() => onKey(key)}
          accessibilityRole="button"
          accessibilityLabel={key === 'back' ? 'Backspace' : key === '.' ? 'Decimal point' : key}
        >
          <Text style={np.keyText}>
            {key === 'back' ? '⌫' : key}
          </Text>
        </Pressable>
      ))}
    </View>
  )
}

const np = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    marginHorizontal: 20,
    gap: 10,
  },
  key: {
    // 3 per row; 20px margins each side, 2 gaps of 10px = 40px total gap, so (width - 40 - 20 - 20) / 3
    width: '30%',
    // Grow to fill — use flexBasis instead of width for percentage math
    flexGrow: 1,
    minHeight: 56,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.blackA08,
  },
  keyPressed: {
    backgroundColor: theme.bg,
  },
  keyText: {
    fontSize: 22,
    fontFamily: theme.font.medium,
    color: theme.ink,
    lineHeight: 28,
  },
})

// ── Amount display helper ─────────────────────────────────────────────────────

/** Returns display string for the raw numpad string, with currency prefix. */
function displayAmount(raw: string, currency: string): string {
  if (!raw || raw === '') return `${currency} —`
  return `${currency} ${raw}`
}

// ── Field wrapper (simplified, no low-conf dot) ───────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={fld.wrapper}>
      <Text style={fld.label}>{label}</Text>
      {children}
    </View>
  )
}

const fld = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  label: { fontSize: 13, fontFamily: theme.font.medium, color: theme.muted, marginBottom: 6 },
})

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ManualScreen() {
  const router = useRouter()

  // ── Categories ────────────────────────────────────────────────────────────
  const [categories, setCategories] = useState<Category[]>([])
  const [recentIds, setRecentIds] = useState<string[]>([])

  // ── Form state ────────────────────────────────────────────────────────────
  /** Raw numpad string, e.g. "12.5" — no currency symbols */
  const [amountRaw, setAmountRaw] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [merchant, setMerchant] = useState('')
  const [spentOn, setSpentOn] = useState(todayISO())
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [notes, setNotes] = useState('')
  const [showMore, setShowMore] = useState(false)

  // ── UI state ──────────────────────────────────────────────────────────────
  const [categorySheetOpen, setCategorySheetOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)

  // ── Load data ─────────────────────────────────────────────────────────────
  useEffect(() => {
    async function loadData() {
      const [cats, recents, { data: userData }] = await Promise.all([
        fetchCategories(),
        recentCategoryIds(4),
        supabase.from('users').select('home_currency').single(),
      ])
      setCategories(cats)
      setRecentIds(recents)
      if (userData?.home_currency) {
        setCurrency(userData.home_currency)
      }
    }
    loadData().catch(() => {})
  }, [])

  // ── Numpad handler ────────────────────────────────────────────────────────
  const handleNumpadKey = useCallback((key: NumpadKey) => {
    setAmountRaw((prev) => {
      if (key === 'back') {
        return prev.slice(0, -1)
      }
      if (key === '.') {
        // Only one decimal point allowed
        if (prev.includes('.')) return prev
        // Leading dot → "0."
        return prev === '' ? '0.' : prev + '.'
      }
      // Prevent leading zeros (e.g. "00" → "0", "0X" → "X")
      if (prev === '0') return key
      return prev + key
    })
  }, [])

  // ── Category helpers ──────────────────────────────────────────────────────
  const selectedCategoryName = useMemo(() => {
    if (!categoryId) return 'Uncategorized'
    return categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized'
  }, [categoryId, categories])

  function handleCategoryCreate(cat: Category) {
    setCategories((prev) => [...prev, cat].sort((a, b) => a.name.localeCompare(b.name)))
  }

  // ── Save ──────────────────────────────────────────────────────────────────
  async function handleSave() {
    setSaveError(null)
    setSaving(true)

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser()
      if (!user) throw new Error('Not signed in')

      // Parse amount — throws MoneyParseError on bad input
      const amount_minor = parseAmountToMinor(amountRaw || '0', currency)

      // Build and validate payload
      const validated = expenseInsertSchema.parse({
        merchant: merchant.trim(),
        amount_minor,
        currency,
        spent_on: spentOn,
        origin: 'manual' as const,
        category_id: categoryId ?? null,
        notes: notes.trim() || null,
        tags: [],
        billable: false,
        reimbursable: false,
      })

      const { error: insertError } = await supabase.from('expenses').insert({
        ...validated,
        amount_minor: Number(validated.amount_minor),
        tax_minor: null,
        user_id: user.id,
        receipt_id: null,
        transaction_id: null,
        needs_review: false,
        origin: 'manual',
      })

      if (insertError) throw new Error(insertError.message)

      // Fire-and-forget duplicate detection kick (best-effort, never blocks save)
      supabase.functions.invoke('detect-duplicates', { body: { user_id: user.id } }).catch(() => {})

      setShowSuccess(true)
    } catch (err: unknown) {
      const msg =
        err instanceof MoneyParseError
          ? `Invalid amount: ${err.message}`
          : err instanceof Error
            ? err.message
            : 'Could not save expense. Please try again.'
      setSaveError(msg)
    } finally {
      setSaving(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <>
      <SuccessModal
        visible={showSuccess}
        title="Expense Added!"
        body="Your expense has been saved."
        onDone={() => router.replace('/')}
      />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        {/* Header */}
        <View style={styles.header}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Text style={styles.backGlyph}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Add expense</Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {/* Amount display */}
          <View style={styles.amountDisplay}>
            <Text
              style={[styles.amountText, !amountRaw && styles.amountPlaceholder]}
              accessibilityLabel={`Amount: ${displayAmount(amountRaw, currency)}`}
              accessibilityRole="text"
            >
              {displayAmount(amountRaw, currency)}
            </Text>
          </View>

          {/* Numpad */}
          <Numpad onKey={handleNumpadKey} />

          {/* Divider */}
          <View style={styles.divider} />

          {/* Fields */}
          <View style={styles.fieldsSection}>
            {/* Merchant */}
            <Field label="Merchant">
              <TextInput
                style={styles.input}
                value={merchant}
                onChangeText={setMerchant}
                placeholder="Who did you pay?"
                placeholderTextColor={theme.muted}
                autoCapitalize="words"
                returnKeyType="next"
                accessibilityLabel="Merchant"
              />
            </Field>

            {/* Date */}
            <Field label="Date">
              <DatePicker value={spentOn} onChange={setSpentOn} />
            </Field>

            {/* Category */}
            <Field label="Category">
              <Pressable
                style={styles.selectRow}
                onPress={() => setCategorySheetOpen(true)}
                accessibilityRole="button"
                accessibilityLabel={`Category: ${selectedCategoryName}. Tap to change.`}
              >
                <Text style={styles.selectRowText}>{selectedCategoryName}</Text>
                <Text style={styles.selectChevron}>›</Text>
              </Pressable>
            </Field>

            {/* More section toggle */}
            <Pressable
              style={styles.moreToggle}
              onPress={() => setShowMore((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={showMore ? 'Hide more options' : 'More options: currency and notes'}
            >
              <Text style={styles.moreToggleText}>
                {showMore ? '▲ Less' : '▼ More'}
              </Text>
            </Pressable>

            {showMore && (
              <>
                {/* Currency */}
                <Field label="Currency">
                  <TextInput
                    style={[styles.input, styles.currencyInput]}
                    value={currency}
                    onChangeText={(t) => setCurrency(t.toUpperCase().slice(0, 3))}
                    placeholder="USD"
                    placeholderTextColor={theme.muted}
                    autoCapitalize="characters"
                    maxLength={3}
                    returnKeyType="next"
                    accessibilityLabel="Currency (3-letter code)"
                    accessibilityHint="e.g. USD, EUR, GBP"
                  />
                </Field>

                {/* Notes */}
                <Field label="Notes">
                  <TextInput
                    style={[styles.input, styles.notesInput]}
                    value={notes}
                    onChangeText={setNotes}
                    placeholder="Add a note…"
                    placeholderTextColor={theme.muted}
                    multiline
                    numberOfLines={3}
                    returnKeyType="done"
                    accessibilityLabel="Notes"
                  />
                </Field>
              </>
            )}
          </View>

          {/* Save error inline alert */}
          {saveError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </View>
          )}

          {/* Save CTA */}
          <Pressable
            style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={saving}
            accessibilityRole="button"
            accessibilityLabel="Save expense"
          >
            {saving ? (
              <ActivityIndicator color={theme.surface} />
            ) : (
              <Text style={styles.saveBtnText}>Save expense</Text>
            )}
          </Pressable>

          <View style={{ height: 120 }} />
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Category Sheet */}
      <CategorySheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        categories={categories}
        recentIds={recentIds}
        selectedId={categoryId}
        onSelect={setCategoryId}
        onCreate={handleCategoryCreate}
      />
    </>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: theme.bg },

  // Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 12,
    paddingHorizontal: 20,
    backgroundColor: theme.bg,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.border,
  },
  backGlyph: {
    fontSize: 24,
    color: theme.ink,
    lineHeight: 28,
    marginTop: -2,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },

  // Scroll
  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 32 },

  // Amount display
  amountDisplay: {
    alignItems: 'center',
    paddingVertical: 32,
    paddingHorizontal: 20,
  },
  amountText: {
    fontSize: 48,
    fontFamily: theme.font.regular,
    color: theme.ink,
    letterSpacing: -1,
  },
  amountPlaceholder: {
    color: theme.muted,
  },

  // Divider
  divider: {
    height: StyleSheet.hairlineWidth,
    backgroundColor: theme.border,
    marginHorizontal: 20,
    marginTop: 16,
    marginBottom: 24,
  },

  // Fields
  fieldsSection: {
    marginHorizontal: 20,
  },
  input: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 48,
  },
  currencyInput: {
    width: 100,
    textAlign: 'center',
    letterSpacing: 2,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },

  // Category select row
  selectRow: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: theme.border,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  selectRowText: {
    fontSize: 15,
    color: theme.ink,
    flex: 1,
  },
  selectChevron: {
    fontSize: 20,
    color: theme.muted,
    marginLeft: 8,
  },

  // More toggle
  moreToggle: {
    paddingVertical: 12,
    marginBottom: 4,
    minHeight: 44,
    justifyContent: 'center',
  },
  moreToggleText: {
    fontSize: 13,
    color: theme.muted,
    fontFamily: theme.font.medium,
  },

  // Error
  errorBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    backgroundColor: theme.alertA10,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.error,
  },
  errorBannerText: {
    fontSize: 14,
    color: theme.errorDeep,
    lineHeight: 20,
  },

  // Save button
  saveBtn: {
    marginHorizontal: 20,
    marginTop: 8,
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 18,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
  },
  saveBtnDisabled: { opacity: 0.6 },
  saveBtnText: {
    color: theme.surface,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },
})
