/**
 * bank.ts — Mobile data layer for bank connections and match proposals.
 *
 * All backend calls go through the `bank-link` Edge Function or direct
 * Supabase table reads (RLS owner-read). The provider identity is never
 * exposed to the mobile layer — we call it "your bank" everywhere.
 *
 * NOTE: The startLink() → browser open-link flow cannot complete an
 * end-to-end click-through in this environment (Expo Go, no dev build).
 * The seam is clean: startLink() returns the hosted link URL; callers
 * open it with expo-web-browser. The exchange() step (public_token →
 * connection_id) is wired but device-tested-later.
 */

import { supabase } from './supabase'
import { formatMinor } from '@expense-tally/core'
import type { BankConnection, MatchProposal, Expense, Transaction } from '@expense-tally/core'

// ── Connections ───────────────────────────────────────────────────────────────

export type { BankConnection }

export async function fetchConnections(): Promise<BankConnection[]> {
  const { data, error } = await supabase
    .from('bank_connections')
    .select('*')
    .neq('status', 'removed')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  return data ?? []
}

/**
 * Calls the bank-link Edge Function to create a link token, then returns
 * the hosted link URL to open with expo-web-browser.
 *
 * The caller opens the URL; on success the provider redirects back and
 * the app calls exchange(publicToken). That handoff is device-tested-later.
 */
export async function startLink(): Promise<{ linkToken: string; url: string }> {
  const { data, error } = await supabase.functions.invoke('bank-link', {
    body: { action: 'create_link_token' },
  })

  if (error) throw new Error(error.message ?? 'Could not start bank connection')

  const linkToken: string = data?.link_token
  // The backend returns a real hosted-link URL served by the bank provider —
  // a full web flow we open in a browser (no native SDK / dev build needed).
  const url: string | undefined = data?.hosted_link_url
  if (!linkToken || !url) throw new Error('Could not start bank connection')

  // NOTE (device-follow-up): the hosted flow redirects back with a public_token
  // on completion; wiring that redirect to exchange(publicToken) needs a deep
  // link + a real device, so the round trip is finished during device testing.
  return { linkToken, url }
}

export type ExchangeResult =
  | { ok: true; connectionId: string }
  | { ok: false; planLimit: true; message: string }
  | { ok: false; planLimit: false; message: string }

/**
 * Exchanges a public token obtained from the hosted link flow.
 * On plan_limit (HTTP 409 from server) surfaces an upgrade hint — never
 * pre-blocks client-side.
 */
export async function exchange(publicToken: string): Promise<ExchangeResult> {
  const { data, error } = await supabase.functions.invoke('bank-link', {
    body: { action: 'exchange', public_token: publicToken },
  })

  // supabase.functions.invoke surfaces HTTP 4xx/5xx in `error`
  if (error) {
    // Try to parse the body for plan_limit
    try {
      const body = typeof error.context?.body === 'string'
        ? JSON.parse(error.context.body)
        : error.context?.body ?? {}
      if (body?.error === 'plan_limit') {
        return { ok: false, planLimit: true, message: body.message ?? 'Upgrade to connect another account.' }
      }
    } catch {
      // fall through
    }
    return { ok: false, planLimit: false, message: error.message ?? 'Could not connect account.' }
  }

  if (data?.error === 'plan_limit') {
    return { ok: false, planLimit: true, message: data.message ?? 'Upgrade to connect another account.' }
  }

  if (!data?.connection_id) {
    return { ok: false, planLimit: false, message: 'Unexpected response from server.' }
  }

  return { ok: true, connectionId: data.connection_id }
}

export type DisconnectResult =
  | { ok: true }
  | { ok: false; message: string }

/**
 * Requests removal of a bank connection. The server marks it
 * pending_removal; we optimistically reflect that in the UI.
 */
export async function disconnect(connectionId: string): Promise<DisconnectResult> {
  const { data, error } = await supabase.functions.invoke('bank-link', {
    body: { action: 'disconnect', connection_id: connectionId },
  })

  if (error) return { ok: false, message: error.message ?? 'Could not disconnect.' }
  if (data?.status === 'pending_removal' || data?.ok) return { ok: true }
  return { ok: true } // treat any non-error as success
}

// ── Match Proposals ───────────────────────────────────────────────────────────

export interface ProposalRow {
  proposal: MatchProposal
  expense: Expense        // the receipt/manual expense
  transaction: Transaction
  formattedExpenseAmount: string
  formattedTxAmount: string
}

/**
 * Fetches all proposed match_proposals and their linked expense + transaction.
 * Returns enriched rows ready for display.
 */
export async function fetchProposals(): Promise<ProposalRow[]> {
  const { data, error } = await supabase
    .from('match_proposals')
    .select(`
      *,
      expense:expenses!match_proposals_expense_id_fkey(*),
      transaction:transactions!match_proposals_transaction_id_fkey(*)
    `)
    .eq('status', 'proposed')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!data) return []

  return data
    .filter((row) => row.expense && row.transaction)
    .map((row) => ({
      proposal: row as unknown as MatchProposal,
      expense: row.expense as unknown as Expense,
      transaction: row.transaction as unknown as Transaction,
      formattedExpenseAmount: formatMinor(
        BigInt((row.expense as unknown as Expense).amount_minor),
        (row.expense as unknown as Expense).currency
      ),
      formattedTxAmount: formatMinor(
        BigInt((row.transaction as unknown as Transaction).amount_minor),
        (row.transaction as unknown as Transaction).currency
      ),
    }))
}

/**
 * Resolves a match proposal.
 *
 * accept:
 *   1. Update the receipt/manual expense: origin='matched', transaction_id,
 *      match_confidence, matched_at = now().
 *   2. Delete the transaction-origin expense that was auto-created for that
 *      transaction (if one exists).
 *   3. Mark proposal accepted + resolved_at = now().
 *
 * reject:
 *   1. Mark proposal rejected + resolved_at = now().
 *   Both expenses are kept as-is.
 */
export async function resolveProposal(
  proposalId: string,
  action: 'accept' | 'reject'
): Promise<void> {
  if (action === 'reject') {
    const { error } = await supabase
      .from('match_proposals')
      .update({ status: 'rejected', resolved_at: new Date().toISOString() })
      .eq('id', proposalId)
    if (error) throw new Error(error.message)
    return
  }

  // accept: fetch the proposal first
  const { data: proposal, error: fetchErr } = await supabase
    .from('match_proposals')
    .select('*')
    .eq('id', proposalId)
    .single()

  if (fetchErr || !proposal) throw new Error(fetchErr?.message ?? 'Proposal not found')
  if (!proposal.transaction_id) throw new Error('Proposal has no transaction_id')

  // Step 1: update the receipt expense
  const { error: expErr } = await supabase
    .from('expenses')
    .update({
      origin: 'matched',
      transaction_id: proposal.transaction_id,
      match_confidence: proposal.score,
      matched_at: new Date().toISOString(),
    })
    .eq('id', proposal.expense_id)

  if (expErr) throw new Error(expErr.message)

  // Step 2: delete the transaction-origin expense for this transaction (if any)
  await supabase
    .from('expenses')
    .delete()
    .eq('transaction_id', proposal.transaction_id)
    .eq('origin', 'transaction')
    .neq('id', proposal.expense_id) // don't delete the receipt expense itself

  // Step 3: mark proposal accepted
  const { error: propErr } = await supabase
    .from('match_proposals')
    .update({ status: 'accepted', resolved_at: new Date().toISOString() })
    .eq('id', proposalId)

  if (propErr) throw new Error(propErr.message)
}

// ── Duplicate Proposals ───────────────────────────────────────────────────────

export interface DuplicateExpenseInfo {
  id: string
  merchant: string | null
  amount_minor: number
  currency: string
  spent_on: string
  origin: string
}

export interface DuplicateProposalRow {
  proposalId: string
  score: number
  /** The original (older) expense */
  original: DuplicateExpenseInfo
  /** The flagged (newer) expense — the one to remove if confirmed duplicate */
  duplicate: DuplicateExpenseInfo
  formattedOriginalAmount: string
  formattedDuplicateAmount: string
}

/**
 * Fetches all proposed duplicate proposals and their two linked expenses.
 * Each row carries the original expense (expense_id) and the flagged duplicate
 * (duplicate_expense_id).
 */
export async function fetchDuplicateProposals(): Promise<DuplicateProposalRow[]> {
  const { data, error } = await supabase
    .from('match_proposals')
    .select(`
      id,
      score,
      expense_id,
      duplicate_expense_id
    `)
    .eq('kind', 'duplicate')
    .eq('status', 'proposed')
    .order('created_at', { ascending: false })

  if (error) throw new Error(error.message)
  if (!data || data.length === 0) return []

  // Collect all expense IDs we need to fetch (original + duplicate)
  const ids = new Set<string>()
  for (const row of data) {
    ids.add(row.expense_id)
    if (row.duplicate_expense_id) ids.add(row.duplicate_expense_id)
  }

  const { data: expenses, error: expErr } = await supabase
    .from('expenses')
    .select('id, merchant, amount_minor, currency, spent_on, origin')
    .in('id', Array.from(ids))

  if (expErr) throw new Error(expErr.message)
  if (!expenses) return []

  const expMap = new Map<string, DuplicateExpenseInfo>()
  for (const e of expenses) {
    expMap.set(e.id, {
      id: e.id,
      merchant: e.merchant,
      amount_minor: e.amount_minor,
      currency: e.currency,
      spent_on: e.spent_on,
      origin: e.origin,
    })
  }

  const rows: DuplicateProposalRow[] = []
  for (const row of data) {
    const original = expMap.get(row.expense_id)
    const duplicate = row.duplicate_expense_id ? expMap.get(row.duplicate_expense_id) : undefined
    if (!original || !duplicate) continue

    rows.push({
      proposalId: row.id,
      score: row.score,
      original,
      duplicate,
      formattedOriginalAmount: formatMinor(BigInt(original.amount_minor), original.currency),
      formattedDuplicateAmount: formatMinor(BigInt(duplicate.amount_minor), duplicate.currency),
    })
  }

  return rows
}

/**
 * Resolves a duplicate proposal.
 *
 * 'dismiss': marks the proposal rejected + resolved_at (keeps both expenses).
 * 'remove': deletes the duplicate_expense_id expense (FK cascade removes the
 *           proposal automatically — do NOT also update it).
 */
export async function resolveDuplicate(
  row: DuplicateProposalRow,
  action: 'dismiss' | 'remove'
): Promise<void> {
  if (action === 'dismiss') {
    const { error } = await supabase
      .from('match_proposals')
      .update({ status: 'rejected', resolved_at: new Date().toISOString() })
      .eq('id', row.proposalId)
    if (error) throw new Error(error.message)
    return
  }

  // 'remove': delete the duplicate expense (proposal cascades away via FK)
  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', row.duplicate.id)
  if (error) throw new Error(error.message)
}

// ── Unmatch ───────────────────────────────────────────────────────────────────

/**
 * Detaches a matched expense from its transaction.
 *
 * - The receipt expense reverts to origin='receipt', clears transaction_id /
 *   match_confidence / matched_at.
 * - A new transaction-origin expense is re-created from the transaction data
 *   so the transaction is still represented in the expense list.
 * - Any accepted proposal linking them is marked rejected (so the system
 *   doesn't re-propose automatically).
 */
export async function unmatch(expenseId: string): Promise<void> {
  // Load the expense
  const { data: expense, error: expErr } = await supabase
    .from('expenses')
    .select('*')
    .eq('id', expenseId)
    .single()

  if (expErr || !expense) throw new Error(expErr?.message ?? 'Expense not found')
  if (expense.origin !== 'matched') throw new Error('Expense is not matched')
  if (!expense.transaction_id) throw new Error('No transaction_id on matched expense')

  const transactionId = expense.transaction_id

  // Load the transaction to reconstruct the transaction-origin expense
  const { data: tx, error: txErr } = await supabase
    .from('transactions')
    .select('*')
    .eq('id', transactionId)
    .single()

  if (txErr || !tx) throw new Error(txErr?.message ?? 'Transaction not found')

  // Revert the receipt expense
  const { error: revertErr } = await supabase
    .from('expenses')
    .update({
      origin: 'receipt',
      transaction_id: null,
      match_confidence: null,
      matched_at: null,
    })
    .eq('id', expenseId)

  if (revertErr) throw new Error(revertErr.message)

  // Re-create the transaction-origin expense
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (user) {
    await supabase.from('expenses').insert({
      user_id: user.id,
      merchant: tx.merchant_name ?? tx.description ?? 'Bank transaction',
      amount_minor: tx.amount_minor,
      currency: tx.currency,
      spent_on: tx.posted_on,
      origin: 'transaction',
      transaction_id: tx.id,
      needs_review: false,
      billable: false,
      reimbursable: false,
      tags: [],
    })
  }

  // Mark any accepted proposal as rejected so it won't re-trigger
  await supabase
    .from('match_proposals')
    .update({ status: 'rejected', resolved_at: new Date().toISOString() })
    .eq('expense_id', expenseId)
    .eq('transaction_id', transactionId)
    .eq('status', 'accepted')
}
