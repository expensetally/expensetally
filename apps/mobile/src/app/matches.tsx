/**
 * /matches — Match Review screen.
 *
 * Lists proposed match_proposals (status='proposed'). Each row shows the
 * receipt/manual expense side-by-side with the bank transaction. The user
 * can Confirm (accept → merges, marks matched) or Keep separate (reject).
 */

import { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import { AmountText } from '../components/ui/amount-text'
import {
  fetchProposals,
  resolveProposal,
  fetchDuplicateProposals,
  resolveDuplicate,
  type ProposalRow,
  type DuplicateProposalRow,
} from '../lib/bank'

// ── Proposal card ─────────────────────────────────────────────────────────────

interface ProposalCardProps {
  row: ProposalRow
  onAccept: (id: string) => void
  onReject: (id: string) => void
  resolving: boolean
}

function ProposalCard({ row, onAccept, onReject, resolving }: ProposalCardProps) {
  const { proposal, expense, transaction, formattedExpenseAmount, formattedTxAmount } = row

  const scorePercent = Math.round(proposal.score * 100)

  // Format dates for display
  function fmtDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }

  return (
    <View style={card.wrap}>
      {/* Match score badge */}
      <View style={card.scoreBadge}>
        <Text style={card.scoreText}>{scorePercent}% match</Text>
      </View>

      {/* Two columns: receipt expense vs transaction */}
      <View style={card.columns}>
        {/* Receipt / manual expense */}
        <View style={card.col}>
          <Text style={card.colLabel}>Your receipt</Text>
          <Text style={card.merchant} numberOfLines={2}>
            {expense.merchant || 'Unknown merchant'}
          </Text>
          <AmountText style={card.amount}>{formattedExpenseAmount}</AmountText>
          <Text style={card.date}>{fmtDate(expense.spent_on)}</Text>
        </View>

        {/* Divider */}
        <View style={card.divider} />

        {/* Bank transaction */}
        <View style={card.col}>
          <Text style={card.colLabel}>Bank transaction</Text>
          <Text style={card.merchant} numberOfLines={2}>
            {transaction.merchant_name ?? transaction.description ?? 'Bank transaction'}
          </Text>
          <AmountText style={card.amount}>{formattedTxAmount}</AmountText>
          <Text style={card.date}>{fmtDate(transaction.posted_on)}</Text>
        </View>
      </View>

      {/* Action buttons */}
      <View style={card.actions}>
        <Pressable
          style={[card.confirmBtn, resolving && card.btnDisabled]}
          onPress={() => onAccept(proposal.id)}
          disabled={resolving}
          accessibilityRole="button"
          accessibilityLabel={`Confirm match between ${expense.merchant || 'receipt'} and ${transaction.merchant_name ?? 'transaction'}`}
        >
          {resolving ? (
            <ActivityIndicator size="small" color={theme.ink} />
          ) : (
            <Text style={card.confirmBtnText}>Confirm match</Text>
          )}
        </Pressable>

        <Pressable
          style={[card.rejectBtn, resolving && card.btnDisabled]}
          onPress={() => onReject(proposal.id)}
          disabled={resolving}
          accessibilityRole="button"
          accessibilityLabel="Keep separate"
        >
          <Text style={card.rejectBtnText}>Keep separate</Text>
        </Pressable>
      </View>
    </View>
  )
}

const card = StyleSheet.create({
  wrap: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 18,
    marginBottom: 16,
    gap: 14,
  },

  scoreBadge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.limeA15,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  scoreText: {
    fontSize: 12,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },

  columns: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
    gap: 4,
  },
  colLabel: {
    fontSize: 11,
    fontFamily: theme.font.medium,
    color: theme.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  merchant: {
    fontSize: 14,
    fontFamily: theme.font.medium,
    color: theme.ink,
    lineHeight: 19,
  },
  amount: {
    fontSize: 15,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },
  date: {
    fontSize: 12,
    color: theme.muted,
  },

  divider: {
    width: 1,
    backgroundColor: theme.blackA08,
    alignSelf: 'stretch',
  },

  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  confirmBtn: {
    flex: 1,
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  rejectBtn: {
    flex: 1,
    borderRadius: theme.radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.blackA14,
  },
  btnDisabled: { opacity: 0.5 },
  confirmBtnText: {
    color: theme.surface,
    fontSize: 14,
    fontFamily: theme.font.medium,
  },
  rejectBtnText: {
    color: theme.ink,
    fontSize: 14,
    fontFamily: theme.font.medium,
  },
})

// ── Duplicate card ────────────────────────────────────────────────────────────

interface DuplicateCardProps {
  row: DuplicateProposalRow
  onDismiss: (row: DuplicateProposalRow) => void
  onRemove: (row: DuplicateProposalRow) => void
  resolving: boolean
}

function DuplicateCard({ row, onDismiss, onRemove, resolving }: DuplicateCardProps) {
  const { original, duplicate, formattedOriginalAmount, formattedDuplicateAmount } = row

  function fmtDate(iso: string): string {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
    })
  }

  function handleRemovePress() {
    Alert.alert(
      'Remove the duplicate?',
      `"${duplicate.merchant || 'This expense'}" will be permanently deleted. The original will be kept.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: () => onRemove(row),
        },
      ]
    )
  }

  return (
    <View style={dc.wrap}>
      {/* Badge */}
      <View style={dc.badge}>
        <Text style={dc.badgeText}>Possible duplicate</Text>
      </View>

      {/* Two columns: original vs flagged */}
      <View style={dc.columns}>
        <View style={dc.col}>
          <Text style={dc.colLabel}>Original</Text>
          <Text style={dc.merchant} numberOfLines={2}>
            {original.merchant || 'Unknown merchant'}
          </Text>
          <AmountText style={dc.amount}>{formattedOriginalAmount}</AmountText>
          <Text style={dc.date}>{fmtDate(original.spent_on)}</Text>
        </View>

        <View style={dc.divider} />

        <View style={dc.col}>
          <Text style={dc.colLabel}>Possible duplicate</Text>
          <Text style={dc.merchant} numberOfLines={2}>
            {duplicate.merchant || 'Unknown merchant'}
          </Text>
          <AmountText style={dc.amount}>{formattedDuplicateAmount}</AmountText>
          <Text style={dc.date}>{fmtDate(duplicate.spent_on)}</Text>
        </View>
      </View>

      {/* Actions */}
      <View style={dc.actions}>
        <Pressable
          style={[dc.dismissBtn, resolving && dc.btnDisabled]}
          onPress={() => onDismiss(row)}
          disabled={resolving}
          accessibilityRole="button"
          accessibilityLabel="Not a duplicate — keep both expenses"
        >
          {resolving ? (
            <ActivityIndicator size="small" color={theme.ink} />
          ) : (
            <Text style={dc.dismissBtnText}>Not a duplicate</Text>
          )}
        </Pressable>

        <Pressable
          style={[dc.removeBtn, resolving && dc.btnDisabled]}
          onPress={handleRemovePress}
          disabled={resolving}
          accessibilityRole="button"
          accessibilityLabel="Remove the duplicate expense"
        >
          <Text style={dc.removeBtnText}>Remove the duplicate</Text>
        </Pressable>
      </View>
    </View>
  )
}

const dc = StyleSheet.create({
  wrap: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 18,
    marginBottom: 16,
    gap: 14,
    borderLeftWidth: 3,
    borderLeftColor: theme.warn,
  },

  badge: {
    alignSelf: 'flex-start',
    backgroundColor: theme.surface,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 12,
    fontFamily: theme.font.semibold,
    color: theme.warnDeep,
  },

  columns: {
    flexDirection: 'row',
    gap: 12,
  },
  col: {
    flex: 1,
    gap: 4,
  },
  colLabel: {
    fontSize: 11,
    fontFamily: theme.font.medium,
    color: theme.muted,
    textTransform: 'uppercase',
    letterSpacing: 0.4,
    marginBottom: 2,
  },
  merchant: {
    fontSize: 14,
    fontFamily: theme.font.medium,
    color: theme.ink,
    lineHeight: 19,
  },
  amount: {
    fontSize: 15,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },
  date: {
    fontSize: 12,
    color: theme.muted,
  },

  divider: {
    width: 1,
    backgroundColor: theme.blackA08,
    alignSelf: 'stretch',
  },

  actions: {
    flexDirection: 'row',
    gap: 10,
  },
  dismissBtn: {
    flex: 1,
    borderRadius: theme.radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
    borderWidth: 1,
    borderColor: theme.blackA14,
  },
  removeBtn: {
    flex: 1,
    backgroundColor: theme.error,
    borderRadius: theme.radius.pill,
    paddingVertical: 13,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 48,
  },
  btnDisabled: { opacity: 0.5 },
  dismissBtnText: {
    color: theme.ink,
    fontSize: 14,
    fontFamily: theme.font.medium,
  },
  removeBtnText: {
    color: theme.surface,
    fontSize: 14,
    fontFamily: theme.font.medium,
  },
})

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function MatchesScreen() {
  const router = useRouter()
  const [proposals, setProposals] = useState<ProposalRow[]>([])
  const [duplicates, setDuplicates] = useState<DuplicateProposalRow[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [resolvingId, setResolvingId] = useState<string | null>(null)
  const [resolveError, setResolveError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      const [matchData, dupData] = await Promise.all([
        fetchProposals(),
        fetchDuplicateProposals(),
      ])
      setProposals(matchData)
      setDuplicates(dupData)
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Could not load proposals.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  async function handleResolve(proposalId: string, action: 'accept' | 'reject') {
    setResolveError(null)
    setResolvingId(proposalId)
    try {
      await resolveProposal(proposalId, action)
      setProposals((prev) => prev.filter((p) => p.proposal.id !== proposalId))
    } catch (err: unknown) {
      setResolveError(err instanceof Error ? err.message : 'Could not resolve match. Please try again.')
    } finally {
      setResolvingId(null)
    }
  }

  async function handleDuplicateResolve(row: DuplicateProposalRow, action: 'dismiss' | 'remove') {
    setResolveError(null)
    setResolvingId(row.proposalId)
    try {
      await resolveDuplicate(row, action)
      setDuplicates((prev) => prev.filter((d) => d.proposalId !== row.proposalId))
    } catch (err: unknown) {
      setResolveError(err instanceof Error ? err.message : 'Could not resolve duplicate. Please try again.')
    } finally {
      setResolvingId(null)
    }
  }

  const isEmpty = !loading && proposals.length === 0 && duplicates.length === 0 && !loadError

  return (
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
        <Text style={styles.headerTitle}>Review matches</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Load error */}
        {loadError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </View>
        )}

        {/* Resolve error */}
        {resolveError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{resolveError}</Text>
          </View>
        )}

        {/* Loading */}
        {loading && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={theme.muted} />
          </View>
        )}

        {/* Possible duplicates section */}
        {!loading && duplicates.length > 0 && (
          <>
            <Text style={styles.sectionHeading}>Possible duplicates</Text>
            <Text style={styles.sectionIntro}>
              These expenses look like they may have been entered more than once. Keep both, or remove the duplicate.
            </Text>
            {duplicates.map((d) => (
              <DuplicateCard
                key={d.proposalId}
                row={d}
                onDismiss={(row) => handleDuplicateResolve(row, 'dismiss')}
                onRemove={(row) => handleDuplicateResolve(row, 'remove')}
                resolving={resolvingId === d.proposalId}
              />
            ))}
          </>
        )}

        {/* Match proposals section */}
        {!loading && proposals.length > 0 && (
          <>
            {duplicates.length > 0 && <View style={styles.sectionSpacer} />}
            <Text style={styles.sectionHeading}>Receipt matches</Text>
            <Text style={styles.sectionIntro}>
              We found receipts that may match your bank transactions. Confirm to merge them, or keep them separate.
            </Text>
            {proposals.map((p) => (
              <ProposalCard
                key={p.proposal.id}
                row={p}
                onAccept={(id) => handleResolve(id, 'accept')}
                onReject={(id) => handleResolve(id, 'reject')}
                resolving={resolvingId === p.proposal.id}
              />
            ))}
          </>
        )}

        {/* Empty state */}
        {isEmpty && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>All caught up</Text>
            <Text style={styles.emptyBody}>
              No pending matches right now. New matches will appear here after your bank transactions are imported.
            </Text>
          </View>
        )}

        <View style={{ height: 48 }} />
      </ScrollView>
    </View>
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
    borderColor: theme.blackA08,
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

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 8, paddingBottom: 40 },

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

  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },

  sectionHeading: {
    fontSize: 16,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginBottom: 6,
  },

  sectionIntro: {
    fontSize: 14,
    color: theme.muted,
    lineHeight: 20,
    marginBottom: 16,
  },

  sectionSpacer: {
    height: 8,
    marginBottom: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.blackA08,
  },

  emptyState: {
    alignItems: 'center',
    paddingVertical: 60,
    paddingHorizontal: 20,
    gap: 10,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    color: theme.muted,
    textAlign: 'center',
    lineHeight: 20,
  },
})
