/**
 * /expenses/[id] — Expense detail screen.
 *
 * Read-only for all fields EXCEPT:
 *   - Category (bottom sheet)
 *   - "Looks right" pill (sets needs_review = false)
 *
 * Shows: receipt image (signed URL, 300 s), merchant, amount, date,
 * category, tags, notes, billable, origin. For failed-receipt origin,
 * shows plain-language error from receipts.raw_extraction.error.
 */

import { useState, useEffect, useCallback, useMemo } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { Image } from 'expo-image'
import { useLocalSearchParams, useRouter } from 'expo-router'
import { formatMinor } from '@expense-tally/core'
import type { Expense, Receipt, Category, Transaction } from '@expense-tally/core'
import { supabase } from '../../lib/supabase'
import { theme } from '../../lib/theme'
import { CategorySheet } from '../../components/category-sheet'
import {
  fetchCategories,
  recentCategoryIds,
} from '../../lib/categories'
import { unmatch } from '../../lib/bank'
import { Button, SelectField, AmountText } from '../../components/ui'

// ── Helpers ───────────────────────────────────────────────────────────────────

function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split('-').map(Number)
  return new Date(y, m - 1, d).toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  })
}

// ── Field display block ───────────────────────────────────────────────────────

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={fld.wrapper}>
      <Text style={fld.label}>{label}</Text>
      {children}
    </View>
  )
}

const fld = StyleSheet.create({
  wrapper: { marginBottom: 20 },
  label: {
    fontFamily: theme.font.medium,
    fontSize: 12,
    color: theme.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 6,
  },
})

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ExpenseDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>()
  const router = useRouter()

  const [expense, setExpense] = useState<Expense | null>(null)
  const [receipt, setReceipt] = useState<Receipt | null>(null)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [matchedTransaction, setMatchedTransaction] = useState<Transaction | null>(null)
  const [categories, setCategories] = useState<Category[]>([])
  const [recentIds, setRecentIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [categorySheetOpen, setCategorySheetOpen] = useState(false)
  const [looksRightSaving, setLooksRightSaving] = useState(false)
  const [looksRightDone, setLooksRightDone] = useState(false)
  const [unmatching, setUnmatching] = useState(false)
  const [unmatchError, setUnmatchError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  // ── Load ──────────────────────────────────────────────────────────────────

  const load = useCallback(async () => {
    if (!id) return

    const [
      { data: expData, error: expErr },
      cats,
      recents,
    ] = await Promise.all([
      supabase.from('expenses').select('*').eq('id', id).single(),
      fetchCategories(),
      recentCategoryIds(4),
    ])

    if (expErr || !expData) {
      setError(expErr?.message ?? 'Expense not found')
      setLoading(false)
      return
    }

    setExpense(expData)
    setCategories(cats)
    setRecentIds(recents)

    // Load receipt if expense has receipt_id
    if (expData.receipt_id) {
      const { data: rData } = await supabase
        .from('receipts')
        .select('*')
        .eq('id', expData.receipt_id)
        .single()

      if (rData) {
        setReceipt(rData)
        // Get signed URL for image
        if (rData.storage_path) {
          const { data: signedData } = await supabase.storage
            .from('receipts')
            .createSignedUrl(rData.storage_path, 300)
          if (signedData?.signedUrl) setImageUrl(signedData.signedUrl)
        }
      }
    }

    // Load matched transaction if origin='matched'
    if (expData.origin === 'matched' && expData.transaction_id) {
      const { data: txData } = await supabase
        .from('transactions')
        .select('*')
        .eq('id', expData.transaction_id)
        .single()
      if (txData) setMatchedTransaction(txData)
    }

    setLoading(false)
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  // ── Category selection ────────────────────────────────────────────────────

  async function handleCategorySelect(categoryId: string) {
    if (!expense) return
    const { error: upErr } = await supabase
      .from('expenses')
      .update({ category_id: categoryId })
      .eq('id', expense.id)

    if (!upErr) {
      setExpense((prev) => prev ? { ...prev, category_id: categoryId } : prev)
    }
  }

  function handleCategoryCreate(cat: Category) {
    setCategories((prev) => [...prev, cat].sort((a, b) => a.name.localeCompare(b.name)))
  }

  // ── "Looks right" ─────────────────────────────────────────────────────────

  async function handleLooksRight() {
    if (!expense) return
    setLooksRightSaving(true)
    const { error: upErr } = await supabase
      .from('expenses')
      .update({ needs_review: false })
      .eq('id', expense.id)

    if (!upErr) {
      setExpense((prev) => prev ? { ...prev, needs_review: false } : prev)
      setLooksRightDone(true)
    }
    setLooksRightSaving(false)
  }

  // ── Unmatch ───────────────────────────────────────────────────────────────

  function handleUnmatch() {
    if (!expense) return
    Alert.alert(
      'Unmatch transaction?',
      'The bank transaction will become its own expense. Your receipt will revert to its original state.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Unmatch',
          style: 'destructive',
          onPress: async () => {
            setUnmatchError(null)
            setUnmatching(true)
            try {
              await unmatch(expense.id)
              // Reload to reflect reverted state
              await load()
              setMatchedTransaction(null)
            } catch (err: unknown) {
              setUnmatchError(
                err instanceof Error ? err.message : 'Could not unmatch. Please try again.'
              )
            } finally {
              setUnmatching(false)
            }
          },
        },
      ]
    )
  }

  // ── Derived values ────────────────────────────────────────────────────────

  const selectedCategoryName = useMemo(() => {
    if (!expense?.category_id) return 'Uncategorized'
    return categories.find((c) => c.id === expense.category_id)?.name ?? 'Uncategorized'
  }, [expense, categories])

  const extractionFailedError = useMemo(() => {
    if (!receipt || receipt.extraction_status !== 'failed') return null
    const raw = receipt.raw_extraction as Record<string, unknown> | null
    if (raw && typeof raw.error === 'string') return raw.error
    return 'We couldn\'t read this receipt automatically.'
  }, [receipt])

  // ── Render ────────────────────────────────────────────────────────────────

  if (loading) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Text style={styles.backGlyph}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Expense</Text>
        </View>
        <View style={styles.loadingWrap}>
          <ActivityIndicator size="large" color={theme.muted} />
        </View>
      </View>
    )
  }

  if (error || !expense) {
    return (
      <View style={styles.screen}>
        <View style={styles.header}>
          <Pressable
            style={styles.backBtn}
            onPress={() => router.back()}
            accessibilityRole="button"
            accessibilityLabel="Back"
          >
            <Text style={styles.backGlyph}>‹</Text>
          </Pressable>
          <Text style={styles.headerTitle}>Expense</Text>
        </View>
        <View style={styles.loadingWrap}>
          <Text style={styles.errorText}>{error ?? 'Expense not found'}</Text>
        </View>
      </View>
    )
  }

  return (
    <>
      <View style={styles.screen}>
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
          <Text style={styles.headerTitle}>Expense</Text>
        </View>

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          {/* Receipt image (receipt-origin only) */}
          {expense.origin === 'receipt' && (
            imageUrl ? (
              <Image
                source={{ uri: imageUrl }}
                style={styles.receiptImage}
                contentFit="contain"
                accessibilityLabel="Receipt image"
              />
            ) : (
              <View style={styles.imagePlaceholder}>
                {receipt ? (
                  <ActivityIndicator color={theme.muted} />
                ) : null}
              </View>
            )
          )}

          {/* Failed receipt banner */}
          {extractionFailedError && (
            <View style={styles.failedBanner}>
              <Text style={styles.failedBannerTitle}>Scan failed</Text>
              <Text style={styles.failedBannerBody}>{extractionFailedError}</Text>
            </View>
          )}

          {/* Needs-review banner + "Looks right" pill (inline banner — NOT a modal) */}
          {expense.needs_review && !looksRightDone && (
            <View style={styles.reviewBanner}>
              <Text style={styles.reviewBannerText}>
                This expense needs your review.
              </Text>
              <Pressable
                style={[styles.looksRightPill, looksRightSaving && styles.looksRightPillDisabled]}
                onPress={handleLooksRight}
                disabled={looksRightSaving}
                accessibilityRole="button"
                accessibilityLabel="Looks right — mark as reviewed"
              >
                {looksRightSaving ? (
                  <ActivityIndicator size="small" color={theme.ink} />
                ) : (
                  <Text style={styles.looksRightText}>Looks right ✓</Text>
                )}
              </Pressable>
            </View>
          )}

          {/* Inline "Marked as reviewed" BANNER — NOT a modal */}
          {looksRightDone && !expense.needs_review && (
            <View style={[styles.reviewBanner, styles.reviewBannerDone]}>
              <Text style={styles.reviewBannerText}>Marked as reviewed.</Text>
            </View>
          )}

          {/* Fields card */}
          <View style={styles.fieldsCard}>

            <Field label="Merchant">
              <Text style={styles.fieldValue}>{expense.merchant || '—'}</Text>
            </Field>

            <Field label="Amount">
              <AmountText style={styles.fieldValueLarge}>
                {formatMinor(BigInt(expense.amount_minor), expense.currency)}
              </AmountText>
              {expense.currency !== 'USD' && (
                <Text style={styles.fieldMuted}>{expense.currency}</Text>
              )}
            </Field>

            <Field label="Date">
              <Text style={styles.fieldValue}>{formatDisplayDate(expense.spent_on)}</Text>
            </Field>

            {/* Category — tappable SelectField */}
            <Field label="Category">
              <SelectField
                value={selectedCategoryName !== 'Uncategorized' ? selectedCategoryName : undefined}
                placeholder="Uncategorized"
                onPress={() => setCategorySheetOpen(true)}
                accessibilityLabel={`Category: ${selectedCategoryName}. Tap to change.`}
              />
            </Field>

            {expense.tax_minor != null && (
              <Field label="Tax">
                <AmountText style={styles.fieldValue}>
                  {formatMinor(BigInt(expense.tax_minor), expense.currency)}
                </AmountText>
              </Field>
            )}

            {expense.notes ? (
              <Field label="Notes">
                <Text style={styles.fieldValue}>{expense.notes}</Text>
              </Field>
            ) : null}

            {expense.tags && expense.tags.length > 0 && (
              <Field label="Tags">
                <View style={styles.tagsRow}>
                  {expense.tags.map((tag) => (
                    <View key={tag} style={styles.tag}>
                      <Text style={styles.tagText}>{tag}</Text>
                    </View>
                  ))}
                </View>
              </Field>
            )}

            <Field label="Billable">
              <Text style={styles.fieldValue}>{expense.billable ? 'Yes' : 'No'}</Text>
            </Field>

            <Field label="Reimbursable">
              <Text style={styles.fieldValue}>{expense.reimbursable ? 'Yes' : 'No'}</Text>
            </Field>

            <Field label="Origin">
              <Text style={styles.fieldMuted}>
                {expense.origin === 'receipt'
                  ? 'From receipt'
                  : expense.origin === 'manual'
                  ? 'Manual entry'
                  : expense.origin === 'transaction'
                  ? 'Bank transaction'
                  : expense.origin === 'matched'
                  ? 'Matched with bank transaction'
                  : expense.origin}
              </Text>
            </Field>

          </View>

          {/* Matched transaction info + Unmatch action */}
          {expense.origin === 'matched' && matchedTransaction && (
            <View style={styles.matchedCard}>
              <Text style={styles.matchedCardTitle}>Matched transaction</Text>

              <View style={styles.matchedRow}>
                <Text style={styles.matchedLabel}>Merchant</Text>
                <Text style={styles.matchedValue}>
                  {matchedTransaction.merchant_name ?? matchedTransaction.description ?? 'Bank transaction'}
                </Text>
              </View>
              <View style={styles.matchedRow}>
                <Text style={styles.matchedLabel}>Amount</Text>
                <AmountText style={styles.matchedValue}>
                  {formatMinor(BigInt(matchedTransaction.amount_minor), matchedTransaction.currency)}
                </AmountText>
              </View>
              <View style={styles.matchedRow}>
                <Text style={styles.matchedLabel}>Posted</Text>
                <Text style={styles.matchedValue}>{matchedTransaction.posted_on}</Text>
              </View>
              {expense.match_confidence != null && (
                <View style={styles.matchedRow}>
                  <Text style={styles.matchedLabel}>Confidence</Text>
                  <Text style={styles.matchedValue}>
                    {Math.round(expense.match_confidence * 100)}%
                  </Text>
                </View>
              )}

              {unmatchError && (
                <Text style={styles.unmatchError} accessibilityRole="alert">
                  {unmatchError}
                </Text>
              )}

              <View style={styles.unmatchBtnWrap}>
                <Button
                  variant="secondary"
                  onPress={handleUnmatch}
                  disabled={unmatching}
                  fullWidth={false}
                  accessibilityLabel="Unmatch from bank transaction"
                >
                  {unmatching ? 'Unmatching…' : 'Unmatch'}
                </Button>
              </View>
            </View>
          )}

          <View style={{ height: 48 }} />
        </ScrollView>
      </View>

      {/* Category Sheet */}
      <CategorySheet
        visible={categorySheetOpen}
        onClose={() => setCategorySheetOpen(false)}
        categories={categories}
        recentIds={recentIds}
        selectedId={expense.category_id}
        onSelect={handleCategorySelect}
        onCreate={handleCategoryCreate}
      />
    </>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },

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
    borderColor: theme.borderInput,
  },
  backGlyph: {
    fontFamily: theme.font.regular,
    fontSize: 24,
    color: theme.ink,
    lineHeight: 28,
    marginTop: -2,
  },
  headerTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 22,
    color: theme.ink,
  },

  loadingWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorText: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.muted,
    textAlign: 'center',
  },

  scroll: { flex: 1 },
  scrollContent: { paddingBottom: 40 },

  receiptImage: {
    width: '100%',
    height: 260,
    backgroundColor: theme.surface,
    marginBottom: 16,
  },
  imagePlaceholder: {
    width: '100%',
    height: 160,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },

  // Failed banner — alertA10 overlay, error left-border
  failedBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    backgroundColor: theme.alertA10,
    borderRadius: theme.radius.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.error,
  },
  failedBannerTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 14,
    color: theme.ink,
    marginBottom: 4,
  },
  failedBannerBody: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.muted,
    lineHeight: 18,
  },

  // Review banner — limeA15 overlay, accent left-border
  reviewBanner: {
    marginHorizontal: 20,
    marginBottom: 12,
    padding: 14,
    backgroundColor: theme.limeA15,
    borderRadius: theme.radius.md,
    borderLeftWidth: 3,
    borderLeftColor: theme.accent,
    gap: 10,
  },
  reviewBannerDone: {
    borderLeftColor: theme.accentDeep,
  },
  reviewBannerText: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.ink,
    lineHeight: 20,
  },
  looksRightPill: {
    alignSelf: 'flex-start',
    backgroundColor: theme.accent,
    borderRadius: 999,
    paddingVertical: 8,
    paddingHorizontal: 16,
    minHeight: 36,
    justifyContent: 'center',
    alignItems: 'center',
  },
  looksRightPillDisabled: {
    opacity: 0.6,
  },
  looksRightText: {
    fontFamily: theme.font.semibold,
    fontSize: 13,
    color: theme.ink,
  },

  // Fields card — white surface with card radius + shadow
  fieldsCard: {
    marginHorizontal: 20,
    marginTop: 8,
    marginBottom: 12,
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

  fieldValue: {
    fontFamily: theme.font.regular,
    fontSize: 16,
    color: theme.ink,
    lineHeight: 22,
  },
  fieldValueLarge: {
    fontFamily: theme.font.semibold,
    fontSize: 26,
    color: theme.ink,
    letterSpacing: -0.3,
  },
  fieldMuted: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.muted,
    marginTop: 2,
  },

  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  tag: {
    backgroundColor: theme.cream,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderWidth: 1,
    borderColor: theme.borderCard,
  },
  tagText: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.ink,
  },

  // Matched transaction card — surface + accent left-border
  matchedCard: {
    marginHorizontal: 20,
    marginBottom: 12,
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 20,
    borderLeftWidth: 3,
    borderLeftColor: theme.accent,
    gap: 8,
    // L2 shadow
    shadowColor: theme.ink,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 12,
    elevation: 3,
  },
  matchedCardTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 13,
    color: theme.ink,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  matchedRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  matchedLabel: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.muted,
    flexShrink: 0,
  },
  matchedValue: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.ink,
    textAlign: 'right',
    flex: 1,
  },
  unmatchError: {
    fontFamily: theme.font.regular,
    fontSize: 13,
    color: theme.errorDeep,
    marginTop: 4,
  },
  unmatchBtnWrap: {
    marginTop: 8,
    alignItems: 'flex-start',
  },
})
