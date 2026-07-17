/**
 * BudgetSheet — bottom sheet for creating or editing a budget.
 *
 * Create mode: amount, scope (Overall or category), alert threshold (preset chips),
 *   currency (in a "More" section, defaults to home_currency), Save.
 * Edit mode: same fields pre-filled, plus a Delete button. Shows SuccessSheet on save.
 *
 * Error handling:
 *   plan_limit → inline upgrade hint ("Free includes one budget. Upgrade for more.")
 *   duplicate  → "You already have a budget for that category."
 *   other      → inline error banner
 *
 * Design: matches manual.tsx / category-sheet.tsx patterns — bottom-anchored surface
 * card, top corners radius 26, no extra deps.
 */

import { useState, useEffect } from 'react'
import {
  Modal,
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Platform,
  KeyboardAvoidingView,
} from 'react-native'
import { parseAmountToMinor, formatMinor } from '@expense-tally/core'
import type { Budget, Category } from '@expense-tally/core'
import { theme } from '../lib/theme'
import { CategorySheet } from './category-sheet'
import { SuccessModal } from './success-modal'
import { createBudget, updateBudget, deleteBudget } from '../lib/budgets'

// ── Threshold chips ───────────────────────────────────────────────────────────

const THRESHOLD_PRESETS = [50, 80, 90, 100]

// ── Props ─────────────────────────────────────────────────────────────────────

interface BudgetSheetProps {
  visible: boolean
  onClose: () => void
  /** If provided, opens in edit mode with this budget pre-filled. */
  budget?: Budget | null
  /** All unarchived categories for the category picker. */
  categories: Category[]
  /** Home currency — used as default for new budgets. */
  homeCurrency: string
  /** Called after a successful create or update so the parent can refresh. */
  onSaved: () => void
  /** Called after a successful delete so the parent can refresh. */
  onDeleted?: () => void
}

// ── Main component ────────────────────────────────────────────────────────────

export function BudgetSheet({
  visible,
  onClose,
  budget,
  categories,
  homeCurrency,
  onSaved,
  onDeleted,
}: BudgetSheetProps) {
  const isEdit = !!budget

  // ── Form state ──────────────────────────────────────────────────────────
  const [amountRaw, setAmountRaw] = useState('')
  const [scopeOverall, setScopeOverall] = useState(true)
  const [categoryId, setCategoryId] = useState<string | null>(null)
  const [threshold, setThreshold] = useState(80)
  const [currency, setCurrency] = useState(homeCurrency)
  const [showMore, setShowMore] = useState(false)

  // ── UI state ────────────────────────────────────────────────────────────
  const [catSheetOpen, setCatSheetOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [planLimitHit, setPlanLimitHit] = useState(false)
  const [showSuccess, setShowSuccess] = useState(false)

  // Populate fields when editing
  useEffect(() => {
    if (visible && budget) {
      // Display amount from minor: formatMinor gives e.g. "USD 12.50" — strip the currency prefix
      const formatted = formatMinor(BigInt(budget.amount_minor), budget.currency)
      // formatted is like "USD 12.50" or "$12.50" — we just want the numeric part for the input
      const numericPart = formatted.replace(/^[A-Z]{3}\s/, '').replace(/[^0-9.]/g, '')
      setAmountRaw(numericPart)
      setScopeOverall(budget.category_id === null)
      setCategoryId(budget.category_id)
      setThreshold(budget.alert_threshold_pct)
      setCurrency(budget.currency)
      setShowMore(false)
      setError(null)
      setPlanLimitHit(false)
    } else if (visible && !budget) {
      // Reset for create mode
      setAmountRaw('')
      setScopeOverall(true)
      setCategoryId(null)
      setThreshold(80)
      setCurrency(homeCurrency)
      setShowMore(false)
      setError(null)
      setPlanLimitHit(false)
    }
  }, [visible, budget, homeCurrency])

  function handleClose() {
    setError(null)
    setPlanLimitHit(false)
    onClose()
  }

  // ── Save handler ────────────────────────────────────────────────────────
  async function handleSave() {
    setError(null)
    setPlanLimitHit(false)

    const rawTrimmed = amountRaw.trim()
    if (!rawTrimmed) {
      setError('Please enter a monthly limit amount.')
      return
    }
    if (!scopeOverall && !categoryId) {
      setError('Please choose a category or select Overall.')
      return
    }

    let amount_minor: number
    try {
      amount_minor = Number(parseAmountToMinor(rawTrimmed, currency))
    } catch {
      setError('Invalid amount. Enter a number like 500 or 1200.50.')
      return
    }

    if (amount_minor <= 0) {
      setError('Amount must be greater than zero.')
      return
    }

    setSaving(true)
    try {
      if (isEdit && budget) {
        const result = await updateBudget(budget.id, {
          category_id: scopeOverall ? null : categoryId,
          amount_minor,
          currency,
          alert_threshold_pct: threshold,
        })
        if (!result.ok) {
          if (result.reason === 'duplicate') {
            setError('You already have a budget for that category.')
          } else {
            setError(result.message)
          }
          return
        }
      } else {
        const result = await createBudget({
          category_id: scopeOverall ? null : categoryId,
          amount_minor,
          currency,
          alert_threshold_pct: threshold,
        })
        if (!result.ok) {
          if (result.reason === 'plan_limit') {
            setPlanLimitHit(true)
          } else if (result.reason === 'duplicate') {
            setError('You already have a budget for that category.')
          } else {
            setError(result.message)
          }
          return
        }
      }

      setShowSuccess(true)
    } finally {
      setSaving(false)
    }
  }

  // ── Delete handler ──────────────────────────────────────────────────────
  async function handleDelete() {
    if (!budget) return
    setDeleting(true)
    try {
      await deleteBudget(budget.id)
      onDeleted?.()
      onClose()
    } catch {
      setError('Could not delete budget. Please try again.')
    } finally {
      setDeleting(false)
    }
  }

  function handleSuccessDone() {
    setShowSuccess(false)
    onSaved()
    onClose()
  }

  // ── Category name display ───────────────────────────────────────────────
  const selectedCategoryName =
    scopeOverall
      ? 'Overall'
      : categories.find((c) => c.id === categoryId)?.name ?? 'Pick a category'

  // ── Render ──────────────────────────────────────────────────────────────
  return (
    <>
      <SuccessModal visible={showSuccess} title="Budget Saved!" body="Your budget has been saved." onDone={handleSuccessDone} />

      <Modal
        visible={visible && !showSuccess}
        transparent
        animationType="slide"
        onRequestClose={handleClose}
        statusBarTranslucent
      >
        {/* Scrim */}
        <Pressable style={styles.scrim} onPress={handleClose} accessibilityLabel="Dismiss" accessibilityRole="button" />

        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          style={styles.kvContainer}
          pointerEvents="box-none"
        >
          <View style={styles.sheet}>
            {/* Drag handle */}
            <View style={styles.handle} />

            <Text style={styles.title}>{isEdit ? 'Edit budget' : 'New budget'}</Text>

            <ScrollView
              style={styles.scroll}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {/* Amount */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Monthly limit</Text>
                <View style={styles.amountRow}>
                  <Text style={styles.currencyPrefix}>{currency}</Text>
                  <TextInput
                    style={styles.amountInput}
                    value={amountRaw}
                    onChangeText={setAmountRaw}
                    placeholder="0.00"
                    placeholderTextColor={theme.muted}
                    keyboardType="decimal-pad"
                    returnKeyType="done"
                    accessibilityLabel="Monthly limit amount"
                  />
                </View>
              </View>

              {/* Scope: Overall vs Category */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Scope</Text>
                <View style={styles.scopeRow}>
                  <Pressable
                    style={[styles.scopeChip, scopeOverall && styles.scopeChipActive]}
                    onPress={() => { setScopeOverall(true); setCategoryId(null) }}
                    accessibilityRole="button"
                    accessibilityLabel="Overall — all expenses"
                    accessibilityState={{ selected: scopeOverall }}
                  >
                    <Text style={[styles.scopeChipText, scopeOverall && styles.scopeChipTextActive]}>
                      Overall
                    </Text>
                  </Pressable>
                  <Pressable
                    style={[styles.scopeChip, !scopeOverall && styles.scopeChipActive]}
                    onPress={() => { setScopeOverall(false); setCatSheetOpen(true) }}
                    accessibilityRole="button"
                    accessibilityLabel="By category"
                    accessibilityState={{ selected: !scopeOverall }}
                  >
                    <Text style={[styles.scopeChipText, !scopeOverall && styles.scopeChipTextActive]}>
                      {scopeOverall ? 'By category' : selectedCategoryName}
                    </Text>
                  </Pressable>
                </View>
                {/* Category picker row when scope is category */}
                {!scopeOverall && categoryId && (
                  <Pressable
                    style={styles.categoryRow}
                    onPress={() => setCatSheetOpen(true)}
                    accessibilityRole="button"
                    accessibilityLabel={`Category: ${selectedCategoryName}. Tap to change.`}
                  >
                    <Text style={styles.categoryRowText}>{selectedCategoryName}</Text>
                    <Text style={styles.categoryRowChevron}>›</Text>
                  </Pressable>
                )}
              </View>

              {/* Alert threshold */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Alert me at</Text>
                <View style={styles.thresholdRow}>
                  {THRESHOLD_PRESETS.map((pct) => (
                    <Pressable
                      key={pct}
                      style={[styles.thresholdChip, threshold === pct && styles.thresholdChipActive]}
                      onPress={() => setThreshold(pct)}
                      accessibilityRole="button"
                      accessibilityLabel={`Alert at ${pct}%`}
                      accessibilityState={{ selected: threshold === pct }}
                    >
                      <Text style={[styles.thresholdChipText, threshold === pct && styles.thresholdChipTextActive]}>
                        {pct}%
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              {/* More section (currency) */}
              <Pressable
                style={styles.moreToggle}
                onPress={() => setShowMore((v) => !v)}
                accessibilityRole="button"
                accessibilityLabel={showMore ? 'Hide more options' : 'More options: currency'}
              >
                <Text style={styles.moreToggleText}>{showMore ? '▲ Less' : '▼ More'}</Text>
              </Pressable>

              {showMore && (
                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Currency</Text>
                  <TextInput
                    style={styles.currencyInput}
                    value={currency}
                    onChangeText={(t) => setCurrency(t.toUpperCase().slice(0, 3))}
                    placeholder="USD"
                    placeholderTextColor={theme.muted}
                    autoCapitalize="characters"
                    maxLength={3}
                    returnKeyType="done"
                    accessibilityLabel="Budget currency (3-letter code)"
                    accessibilityHint="e.g. USD, EUR, GBP"
                  />
                </View>
              )}

              {/* Plan limit hint */}
              {planLimitHit && (
                <View style={styles.planLimitBanner} accessibilityRole="alert">
                  <Text style={styles.planLimitText}>
                    Free includes one budget. Upgrade for more.
                  </Text>
                </View>
              )}

              {/* Generic error */}
              {error && (
                <View style={styles.errorBanner} accessibilityRole="alert">
                  <Text style={styles.errorBannerText}>{error}</Text>
                </View>
              )}

              {/* Save button */}
              <Pressable
                style={[styles.saveBtn, saving && styles.saveBtnDisabled]}
                onPress={handleSave}
                disabled={saving || deleting}
                accessibilityRole="button"
                accessibilityLabel={isEdit ? 'Save changes' : 'Save budget'}
              >
                {saving ? (
                  <ActivityIndicator color={theme.surface} />
                ) : (
                  <Text style={styles.saveBtnText}>{isEdit ? 'Save changes' : 'Save budget'}</Text>
                )}
              </Pressable>

              {/* Delete button (edit mode only) */}
              {isEdit && (
                <Pressable
                  style={[styles.deleteBtn, deleting && styles.saveBtnDisabled]}
                  onPress={handleDelete}
                  disabled={saving || deleting}
                  accessibilityRole="button"
                  accessibilityLabel="Delete budget"
                >
                  {deleting ? (
                    <ActivityIndicator color={theme.error} />
                  ) : (
                    <Text style={styles.deleteBtnText}>Delete budget</Text>
                  )}
                </Pressable>
              )}

              {/* Spacer for keyboard */}
              <View style={{ height: 40 }} />
            </ScrollView>
          </View>
        </KeyboardAvoidingView>
      </Modal>

      {/* Category picker sheet */}
      <CategorySheet
        visible={catSheetOpen}
        onClose={() => setCatSheetOpen(false)}
        categories={categories}
        recentIds={[]}
        selectedId={categoryId}
        onSelect={(id) => { setCategoryId(id); setScopeOverall(false) }}
        onCreate={(cat) => {
          // Parent's categories list won't update inline, but the new cat
          // will be present in the sheet itself via the parent reload cycle.
          setCategoryId(cat.id)
          setScopeOverall(false)
        }}
      />
    </>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: theme.blackA40,
  },
  kvContainer: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: theme.surface,
    borderTopLeftRadius: 26,
    borderTopRightRadius: 26,
    maxHeight: '88%',
    paddingTop: 12,
    paddingHorizontal: 20,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: theme.blackA14,
    marginBottom: 16,
  },
  title: {
    fontSize: 20,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginBottom: 20,
  },
  scroll: {
    flexShrink: 1,
  },

  // Field group
  fieldGroup: {
    marginBottom: 20,
  },
  fieldLabel: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.muted,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },

  // Amount
  amountRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    minHeight: 56,
    gap: 8,
  },
  currencyPrefix: {
    fontSize: 15,
    fontFamily: theme.font.semibold,
    color: theme.muted,
    letterSpacing: 1,
  },
  amountInput: {
    flex: 1,
    fontSize: 28,
    fontFamily: theme.font.regular,
    color: theme.ink,
    letterSpacing: -0.5,
    paddingVertical: 12,
    minHeight: 56,
  },

  // Scope chips
  scopeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  scopeChip: {
    flex: 1,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.blackA08,
    alignItems: 'center',
    minHeight: 48,
    justifyContent: 'center',
  },
  scopeChipActive: {
    backgroundColor: theme.pill,
    borderColor: theme.pill,
  },
  scopeChipText: {
    fontSize: 14,
    fontFamily: theme.font.medium,
    color: theme.ink,
  },
  scopeChipTextActive: {
    color: theme.surface,
  },

  // Category selector row (shown when scope is category and cat is selected)
  categoryRow: {
    marginTop: 8,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    minHeight: 48,
  },
  categoryRowText: {
    flex: 1,
    fontSize: 15,
    color: theme.ink,
  },
  categoryRowChevron: {
    fontSize: 20,
    color: theme.muted,
  },

  // Threshold chips
  thresholdRow: {
    flexDirection: 'row',
    gap: 8,
  },
  thresholdChip: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 999,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.blackA08,
    alignItems: 'center',
    minHeight: 44,
    justifyContent: 'center',
  },
  thresholdChipActive: {
    backgroundColor: theme.pill,
    borderColor: theme.pill,
  },
  thresholdChipText: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.ink,
  },
  thresholdChipTextActive: {
    color: theme.surface,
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

  // Currency input (in More section)
  currencyInput: {
    backgroundColor: theme.bg,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: theme.ink,
    minHeight: 48,
    width: 100,
    textAlign: 'center',
    letterSpacing: 2,
  },

  // Plan limit banner
  planLimitBanner: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: theme.surface,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.warn,
  },
  planLimitText: {
    fontSize: 14,
    color: theme.warnDeep,
    lineHeight: 20,
  },

  // Error banner
  errorBanner: {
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
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 18,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
    marginBottom: 12,
  },
  saveBtnDisabled: {
    opacity: 0.6,
  },
  saveBtnText: {
    color: theme.surface,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },

  // Delete button
  deleteBtn: {
    borderRadius: theme.radius.pill,
    paddingVertical: 18,
    alignItems: 'center',
    minHeight: 56,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.error,
    backgroundColor: theme.surface,
  },
  deleteBtnText: {
    color: theme.errorDeep,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },
})
