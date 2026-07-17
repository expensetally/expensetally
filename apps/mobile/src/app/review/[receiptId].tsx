/**
 * Review & Edit screen — /review/[receiptId]
 *
 * Polls the receipt row every 2 s until extraction_status is 'done'/'failed'
 * (max 30 s, then shows fields editable with a gentle "Still reading" note).
 * Renders: receipt image, confidence-highlighted fields, category sheet,
 * merchant-rule toggle, and a single Save pill.
 * On save: success sheet → back to '/'. Save error: inline alert.
 */

import {
  useState,
  useEffect,
  useRef,
  useCallback,
  useMemo,
} from 'react'
import {
  View,
  Text,
  TextInput,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Switch,
  Platform,
  KeyboardAvoidingView,
} from 'react-native'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import {
  extractedFieldsSchema,
  CONFIDENCE_THRESHOLD,
  parseAmountToMinor,
  formatMinor,
  normalizeMerchant,
} from '@expense-tally/core'
import type { Category, Receipt } from '@expense-tally/core'
import { supabase } from '../../lib/supabase'
import { theme } from '../../lib/theme'
import { CategorySheet } from '../../components/category-sheet'
import { SuccessModal } from '../../components/success-modal'
import {
  fetchCategories,
  recentCategoryIds,
  suggestCategory,
} from '../../lib/categories'
import { buildExpenseFromReview } from '../../lib/review'

// ── Types ─────────────────────────────────────────────────────────────────────

type ExtractionStatus = 'pending' | 'processing' | 'done' | 'failed'

// ── Helpers ───────────────────────────────────────────────────────────────────

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function yesterdayISO(): string {
  const d = new Date()
  d.setDate(d.getDate() - 1)
  return d.toISOString().slice(0, 10)
}

/** Low-confidence: field background tint — uses theme.limeA15 token (rgba(231,254,85,0.15)) */
const LOW_CONF_BG = theme.limeA15

function isLowConfidence(
  field: { value: unknown; confidence: number } | undefined
): boolean {
  if (!field) return true
  return field.confidence < CONFIDENCE_THRESHOLD
}

// ── Date Chips ────────────────────────────────────────────────────────────────

type DateChip = 'today' | 'yesterday' | 'pick'

interface DatePickerProps {
  value: string    // YYYY-MM-DD
  onChange: (date: string) => void
  lowConf: boolean
}

function DatePicker({ value, onChange, lowConf }: DatePickerProps) {
  const today = todayISO()
  const yesterday = yesterdayISO()

  const activeChip: DateChip =
    value === today ? 'today' : value === yesterday ? 'yesterday' : 'pick'

  const [showManual, setShowManual] = useState(activeChip === 'pick')
  const [manualText, setManualText] = useState(
    activeChip === 'pick' ? value : ''
  )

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
    // Only propagate valid-looking dates (schema validates strictly)
    if (/^\d{4}-\d{2}-\d{2}$/.test(text)) {
      onChange(text)
    }
  }

  return (
    <View style={dp.container}>
      <View style={dp.chipRow}>
        {(['today', 'yesterday', 'pick'] as DateChip[]).map((chip) => {
          const actuallyActive =
            chip === 'pick' ? showManual : activeChip === chip
          return (
            <Pressable
              key={chip}
              style={[dp.chip, actuallyActive && dp.chipActive, lowConf && dp.chipLowConf]}
              onPress={() => selectChip(chip)}
              accessibilityRole="button"
              accessibilityLabel={chip === 'pick' ? 'Pick a date' : chip.charAt(0).toUpperCase() + chip.slice(1)}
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
          style={[dp.manualInput, lowConf && dp.lowConfField]}
          value={manualText}
          onChangeText={handleManualChange}
          placeholder="YYYY-MM-DD"
          placeholderTextColor={theme.muted}
          keyboardType="numbers-and-punctuation"
          maxLength={10}
          accessibilityLabel="Date (YYYY-MM-DD)"
          accessibilityHint={lowConf ? 'Low confidence — please check' : undefined}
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
  chipLowConf: {
    // subtle; primary low-conf indicator is the field itself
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
  lowConfField: {
    backgroundColor: LOW_CONF_BG,
    borderColor: theme.accent,
  },
})

// ── Field + label helper ──────────────────────────────────────────────────────

interface FieldProps {
  label: string
  lowConf?: boolean
  children: React.ReactNode
}

function Field({ label, lowConf, children }: FieldProps) {
  return (
    <View style={fld.wrapper}>
      <View style={fld.labelRow}>
        <Text style={fld.label}>{label}</Text>
        {lowConf && <View style={fld.dot} />}
      </View>
      {children}
    </View>
  )
}

const fld = StyleSheet.create({
  wrapper: { marginBottom: 16 },
  labelRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 6 },
  label: { fontSize: 13, fontFamily: theme.font.medium, color: theme.muted },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: theme.accent,
    marginLeft: 6,
    // accent dot for low-confidence fields
  },
})

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ReviewScreen() {
  const { receiptId } = useLocalSearchParams<{ receiptId: string }>()
  const router = useRouter()

  // ── Receipt polling state ─────────────────────────────────────────────────
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [pollTimeout, setPollTimeout] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const pollStartRef = useRef<number>(Date.now())

  // ── Categories / merchant rules ───────────────────────────────────────────
  const [categories, setCategories] = useState<Category[]>([])
  const [recentIds, setRecentIds] = useState<string[]>([])
  const [merchantRules, setMerchantRules] = useState<
    Array<{ merchant_normalized: string; category_id: string }>
  >([])

  // ── Form fields ───────────────────────────────────────────────────────────
  const [merchant, setMerchant] = useState('')
  const [amountRaw, setAmountRaw] = useState('')
  const [currency, setCurrency] = useState('USD')
  const [spentOn, setSpentOn] = useState(todayISO())
  const [taxRaw, setTaxRaw] = useState('')
  const [notes, setNotes] = useState('')
  const [tags, setTags] = useState<string[]>([])
  const [billable, setBillable] = useState(false)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [showExtras, setShowExtras] = useState(false)

  // ── Merchant rule toggle ──────────────────────────────────────────────────
  const [suggestedCategoryId, setSuggestedCategoryId] = useState<string | null>(null)
  const [rememberCategory, setRememberCategory] = useState(false)

  // ── UI state ──────────────────────────────────────────────────────────────
  const [categorySheetOpen, setCategorySheetOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [showSuccess, setShowSuccess] = useState(false)
  const [homeCurrency, setHomeCurrency] = useState('USD')
  const [fieldsInitialized, setFieldsInitialized] = useState(false)

  // ── Confidence tracking ───────────────────────────────────────────────────
  const [confidenceMap, setConfidenceMap] = useState<Record<string, number | null>>({
    merchant: null,
    total_minor: null,
    date: null,
    tax_minor: null,
    currency: null,
  })

  // ── Load initial data ─────────────────────────────────────────────────────
  useEffect(() => {
    async function loadData() {
      const [cats, recents, { data: userData }, { data: rulesData }] = await Promise.all([
        fetchCategories(),
        recentCategoryIds(4),
        supabase.from('users').select('home_currency').single(),
        supabase.from('merchant_rules').select('merchant_normalized, category_id'),
      ])

      setCategories(cats)
      setRecentIds(recents)
      if (userData?.home_currency) {
        setHomeCurrency(userData.home_currency)
        setCurrency(userData.home_currency)
      }
      if (rulesData) setMerchantRules(rulesData)
    }
    loadData().catch(() => {})
  }, [])

  // ── Poll receipt ──────────────────────────────────────────────────────────
  const stopPolling = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current)
      intervalRef.current = null
    }
  }, [])

  const fetchReceipt = useCallback(async () => {
    if (!receiptId) return

    const { data } = await supabase
      .from('receipts')
      .select('*')
      .eq('id', receiptId)
      .single()

    if (!data) return

    setReceipt(data)

    const status = data.extraction_status as ExtractionStatus
    const elapsed = Date.now() - pollStartRef.current

    if (status === 'done' || status === 'failed') {
      stopPolling()
    } else if (elapsed >= 30_000) {
      stopPolling()
      setPollTimeout(true)
    }

    // Get signed image URL once we have storage_path
    if (data.storage_path && !imageUrl) {
      const { data: signedData } = await supabase.storage
        .from('receipts')
        .createSignedUrl(data.storage_path, 300)
      if (signedData?.signedUrl) setImageUrl(signedData.signedUrl)
    }
  }, [receiptId, imageUrl, stopPolling])

  useEffect(() => {
    fetchReceipt()
    intervalRef.current = setInterval(fetchReceipt, 2_000)
    return () => stopPolling()
  }, [fetchReceipt, stopPolling])

  // ── Initialize form from extracted fields ─────────────────────────────────
  useEffect(() => {
    if (!receipt) return
    const status = receipt.extraction_status as ExtractionStatus
    if (status !== 'done' && status !== 'failed' && !pollTimeout) return
    if (fieldsInitialized) return

    setFieldsInitialized(true)

    if (receipt.extracted) {
      const parsed = extractedFieldsSchema.safeParse(receipt.extracted)
      if (parsed.success) {
        const f = parsed.data
        const conf: Record<string, number | null> = {
          merchant: f.merchant?.confidence ?? null,
          total_minor: f.total_minor?.confidence ?? null,
          date: f.date?.confidence ?? null,
          tax_minor: f.tax_minor?.confidence ?? null,
          currency: f.currency?.confidence ?? null,
        }
        setConfidenceMap(conf)

        if (f.merchant?.value) setMerchant(f.merchant.value)
        if (f.total_minor?.value != null) {
          const cur = f.currency?.value ?? homeCurrency
          setAmountRaw(
            (f.total_minor.value / Math.pow(10, cur === 'JPY' ? 0 : 2)).toFixed(
              cur === 'JPY' ? 0 : 2
            )
          )
        }
        if (f.currency?.value) setCurrency(f.currency.value)
        if (f.date?.value) setSpentOn(f.date.value)
        if (f.tax_minor?.value != null) {
          const cur = f.currency?.value ?? homeCurrency
          setTaxRaw(
            (f.tax_minor.value / Math.pow(10, cur === 'JPY' ? 0 : 2)).toFixed(
              cur === 'JPY' ? 0 : 2
            )
          )
        }
      }
    }
  }, [receipt, pollTimeout, fieldsInitialized, homeCurrency])

  // ── Suggest category from merchant rule ───────────────────────────────────
  useEffect(() => {
    if (!merchant || merchantRules.length === 0) return
    const suggested = suggestCategory(merchant, merchantRules)
    setSuggestedCategoryId(suggested)
    if (suggested && !categoryId) {
      setCategoryId(suggested)
    }
  }, [merchant, merchantRules]) // eslint-disable-line react-hooks/exhaustive-deps

  // ── Derived: is field low confidence? ────────────────────────────────────
  const isLow = (field: string) => {
    const c = confidenceMap[field]
    return c === null || c < CONFIDENCE_THRESHOLD
  }

  // ── Selected category name ────────────────────────────────────────────────
  const selectedCategoryName = useMemo(() => {
    if (!categoryId) return 'Uncategorized'
    return categories.find((c) => c.id === categoryId)?.name ?? 'Uncategorized'
  }, [categoryId, categories])

  // ── Handle category change ────────────────────────────────────────────────
  function handleCategorySelect(id: string) {
    setCategoryId(id)
    // Default "remember" toggle ON when user changes away from suggestion
    if (id !== suggestedCategoryId) {
      setRememberCategory(true)
    }
  }

  // ── Handle "New category" created via sheet ───────────────────────────────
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

      // Build and validate payload (throws ZodError or MoneyParseError on bad input)
      const validated = buildExpenseFromReview({
        merchant,
        amountRaw,
        currency,
        taxRaw,
        spentOn,
        categoryId,
        notes,
        tags,
        billable,
        reimbursable: false,
        receiptId: receiptId!,
      })

      // Insert expense — amount_minor as JS number (DB column is numeric/int8)
      const { error: insertError } = await supabase.from('expenses').insert({
        ...validated,
        amount_minor: Number(validated.amount_minor),
        tax_minor: validated.tax_minor != null ? Number(validated.tax_minor) : null,
        user_id: user.id,
        receipt_id: receiptId,
        transaction_id: null,
        needs_review: false,
        origin: 'receipt',
      })

      if (insertError) throw new Error(insertError.message)

      // Fire-and-forget duplicate detection kick (best-effort, never blocks save)
      supabase.functions.invoke('detect-duplicates', { body: { user_id: user.id } }).catch(() => {})

      // Upsert merchant rule if toggle is on and merchant normalizes to a key
      if (rememberCategory && categoryId) {
        const key = normalizeMerchant(merchant)
        if (key) {
          await supabase
            .from('merchant_rules')
            .upsert(
              {
                user_id: user.id,
                merchant_normalized: key,
                category_id: categoryId,
              },
              { onConflict: 'user_id,merchant_normalized' }
            )
            .then(() => {}) // best-effort; don't block save success
        }
      }

      setShowSuccess(true)
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : 'Could not save expense. Please try again.'
      setSaveError(msg)
    } finally {
      setSaving(false)
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────
  const extractionDone =
    receipt?.extraction_status === 'done' ||
    receipt?.extraction_status === 'failed' ||
    pollTimeout

  const extractionFailed = receipt?.extraction_status === 'failed'
  const merchantNorm = normalizeMerchant(merchant)
  const showRememberToggle = !!merchantNorm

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
          <Text style={styles.headerTitle}>Review expense</Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          {/* Receipt image */}
          {imageUrl ? (
            <Image
              source={{ uri: imageUrl }}
              style={styles.receiptImage}
              contentFit="contain"
              accessibilityLabel="Receipt image"
            />
          ) : (
            <View style={styles.imagePlaceholder}>
              <ActivityIndicator color={theme.muted} />
            </View>
          )}

          {/* Extraction loading / timeout / failed states */}
          {!extractionDone && (
            <View style={styles.extractingBanner}>
              <ActivityIndicator size="small" color={theme.muted} style={{ marginRight: 8 }} />
              <Text style={styles.extractingText}>Reading your receipt…</Text>
            </View>
          )}

          {pollTimeout && !extractionFailed && (
            <View style={styles.infoBanner}>
              <Text style={styles.infoBannerText}>
                Still reading your receipt — you can fill it in yourself.
              </Text>
            </View>
          )}

          {extractionFailed && (
            <View style={styles.failedBanner}>
              <Text style={styles.failedBannerTitle}>Receipt scan failed</Text>
              <Text style={styles.failedBannerBody}>
                {typeof (receipt?.raw_extraction as Record<string, unknown>)?.error === 'string'
                  ? String((receipt?.raw_extraction as Record<string, unknown>).error)
                  : 'We couldn\'t read this receipt. Fill in the fields below to save your expense.'}
              </Text>
            </View>
          )}

          {/* Fields */}
          <View style={styles.fieldsSection}>
            {/* Merchant */}
            <Field label="Merchant" lowConf={isLow('merchant')}>
              <TextInput
                style={[styles.input, isLow('merchant') && styles.inputLowConf]}
                value={merchant}
                onChangeText={setMerchant}
                placeholder="Who did you pay?"
                placeholderTextColor={theme.muted}
                autoCapitalize="words"
                returnKeyType="next"
                accessibilityLabel="Merchant"
                accessibilityHint={isLow('merchant') ? 'Low confidence — please check' : undefined}
              />
            </Field>

            {/* Total */}
            <Field label="Total" lowConf={isLow('total_minor')}>
              <View style={styles.amountRow}>
                <TextInput
                  style={[styles.input, styles.amountInput, isLow('total_minor') && styles.inputLowConf]}
                  value={amountRaw}
                  onChangeText={setAmountRaw}
                  placeholder="0.00"
                  placeholderTextColor={theme.muted}
                  keyboardType="decimal-pad"
                  returnKeyType="next"
                  accessibilityLabel="Amount"
                  accessibilityHint={isLow('total_minor') ? 'Low confidence — please check' : undefined}
                />
                <TextInput
                  style={[styles.input, styles.currencyInput, isLow('currency') && styles.inputLowConf]}
                  value={currency}
                  onChangeText={(t) => setCurrency(t.toUpperCase().slice(0, 3))}
                  placeholder="USD"
                  placeholderTextColor={theme.muted}
                  autoCapitalize="characters"
                  maxLength={3}
                  returnKeyType="next"
                  accessibilityLabel="Currency"
                  accessibilityHint={isLow('currency') ? 'Low confidence — please check' : undefined}
                />
              </View>
            </Field>

            {/* Date */}
            <Field label="Date" lowConf={isLow('date')}>
              <DatePicker
                value={spentOn}
                onChange={setSpentOn}
                lowConf={isLow('date')}
              />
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

            {/* Remember category toggle — shown when merchant normalizes */}
            {showRememberToggle && (
              <View style={styles.toggleRow}>
                <Text style={styles.toggleLabel} numberOfLines={2}>
                  Remember category for {merchantNorm || merchant}
                </Text>
                <Switch
                  value={rememberCategory}
                  onValueChange={setRememberCategory}
                  trackColor={{ false: theme.blackA14, true: theme.accent }}
                  thumbColor={theme.surface}
                  accessibilityLabel={`Remember category for ${merchantNorm || merchant}`}
                />
              </View>
            )}

            {/* Extras toggle */}
            <Pressable
              style={styles.extrasToggle}
              onPress={() => setShowExtras((v) => !v)}
              accessibilityRole="button"
              accessibilityLabel={showExtras ? 'Hide details' : 'Show tax, notes, and more'}
            >
              <Text style={styles.extrasToggleText}>
                {showExtras ? '▲ Hide details' : '▼ Tax, notes, billable…'}
              </Text>
            </Pressable>

            {showExtras && (
              <>
                {/* Tax */}
                <Field label="Tax" lowConf={isLow('tax_minor')}>
                  <TextInput
                    style={[styles.input, isLow('tax_minor') && styles.inputLowConf]}
                    value={taxRaw}
                    onChangeText={setTaxRaw}
                    placeholder="0.00"
                    placeholderTextColor={theme.muted}
                    keyboardType="decimal-pad"
                    returnKeyType="next"
                    accessibilityLabel="Tax amount"
                    accessibilityHint={isLow('tax_minor') ? 'Low confidence — please check' : undefined}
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

                {/* Billable toggle */}
                <View style={styles.toggleRow}>
                  <Text style={styles.toggleLabel}>Billable</Text>
                  <Switch
                    value={billable}
                    onValueChange={setBillable}
                    trackColor={{ false: theme.blackA14, true: theme.accent }}
                    thumbColor={theme.surface}
                    accessibilityLabel="Billable"
                  />
                </View>
              </>
            )}
          </View>

          {/* Save error inline alert */}
          {saveError && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorBannerText}>{saveError}</Text>
            </View>
          )}

          {/* Save CTA — single black pill */}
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
        onSelect={handleCategorySelect}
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

  // Receipt image
  receiptImage: {
    width: '100%',
    height: 240,
    marginBottom: 16,
    backgroundColor: theme.surface,
  },
  imagePlaceholder: {
    width: '100%',
    height: 180,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  // Banners
  extractingBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    backgroundColor: theme.surface,
    borderRadius: 12,
  },
  extractingText: {
    fontSize: 14,
    color: theme.muted,
  },
  infoBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 12,
    backgroundColor: theme.limeA15,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.accent,
  },
  infoBannerText: {
    fontSize: 14,
    color: theme.ink,
  },
  failedBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    backgroundColor: theme.alertA10,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.error,
  },
  failedBannerTitle: {
    fontSize: 14,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginBottom: 4,
  },
  failedBannerBody: {
    fontSize: 13,
    color: theme.muted,
    lineHeight: 18,
  },

  // Fields section
  fieldsSection: {
    marginHorizontal: 20,
  },

  // Generic input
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
  inputLowConf: {
    backgroundColor: LOW_CONF_BG,
    borderColor: theme.accent,
  },
  notesInput: {
    minHeight: 80,
    textAlignVertical: 'top',
  },

  // Amount + currency row
  amountRow: {
    flexDirection: 'row',
    gap: 8,
  },
  amountInput: { flex: 1 },
  currencyInput: { width: 70, textAlign: 'center' },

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

  // Remember toggle
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    marginBottom: 4,
    gap: 16,
  },
  toggleLabel: {
    flex: 1,
    fontSize: 14,
    color: theme.ink,
    lineHeight: 20,
  },

  // Extras toggle
  extrasToggle: {
    paddingVertical: 12,
    marginBottom: 4,
    minHeight: 44,
    justifyContent: 'center',
  },
  extrasToggleText: {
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
