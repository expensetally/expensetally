/**
 * budgets.ts — Data helpers for the budgets screen.
 *
 * Exports:
 *   fetchBudgets()                  — user's budgets, overall first then by category name
 *   fetchCurrentMonthExpenses(ref)  — expenses in the current month (from reference date)
 *   createBudget(input)             — insert with plan-limit / duplicate error mapping
 *   updateBudget(id, patch)         — patch a budget row
 *   deleteBudget(id)                — hard-delete a budget row
 */

import { monthRange } from '@expense-tally/core'
import type { Budget, Expense } from '@expense-tally/core'
import { supabase } from './supabase'

// ── Result types ──────────────────────────────────────────────────────────────

export type CreateBudgetInput = {
  category_id: string | null
  amount_minor: number
  currency: string
  alert_threshold_pct: number
}

export type CreateBudgetResult =
  | { ok: true; budget: Budget }
  | { ok: false; reason: 'plan_limit' | 'duplicate' | 'error'; message: string }

export type UpdateBudgetPatch = {
  category_id?: string | null
  amount_minor?: number
  currency?: string
  alert_threshold_pct?: number
}

export type UpdateBudgetResult =
  | { ok: true; budget: Budget }
  | { ok: false; reason: 'duplicate' | 'error'; message: string }

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Map a Supabase/Postgres error to our typed result reasons. */
function mapInsertError(err: { code?: string; message?: string }): CreateBudgetResult {
  const msg = err.message ?? 'Unknown error'
  // Postgres trigger raises this for free-plan limit
  if (msg.includes('PLAN_LIMIT:')) {
    return { ok: false, reason: 'plan_limit', message: msg }
  }
  // Unique constraint violation (partial unique index)
  if (err.code === '23505') {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'You already have a budget for that category.',
    }
  }
  return { ok: false, reason: 'error', message: msg }
}

function mapUpdateError(err: { code?: string; message?: string }): UpdateBudgetResult {
  const msg = err.message ?? 'Unknown error'
  if (err.code === '23505') {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'You already have a budget for that category.',
    }
  }
  return { ok: false, reason: 'error', message: msg }
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * fetchBudgets — returns the signed-in user's budgets.
 * Overall budgets (category_id null) are sorted first; per-category by category name.
 * Client-side sort is used because the DB doesn't have a category name join here.
 */
export async function fetchBudgets(): Promise<Budget[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('budgets')
    .select('*')
    .eq('user_id', user.id)
    .order('created_at', { ascending: true })

  if (error) {
    console.warn('[budgets] fetchBudgets error:', error.message)
    return []
  }

  const rows = data ?? []
  // Sort: overall (null category_id) first, then by category_id string (stable)
  return [...rows].sort((a, b) => {
    if (a.category_id === null && b.category_id !== null) return -1
    if (a.category_id !== null && b.category_id === null) return 1
    return (a.category_id ?? '').localeCompare(b.category_id ?? '')
  })
}

/**
 * fetchCurrentMonthExpenses — expenses with spent_on in the same month as reference.
 * Uses monthRange from core to compute [from, to) bounds.
 */
export async function fetchCurrentMonthExpenses(reference: Date): Promise<Expense[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { from, to } = monthRange(reference.getFullYear(), reference.getMonth() + 1)

  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('user_id', user.id)
    .gte('spent_on', from)
    .lt('spent_on', to)
    .order('spent_on', { ascending: false })

  if (error) {
    console.warn('[budgets] fetchCurrentMonthExpenses error:', error.message)
    return []
  }

  return data ?? []
}

/**
 * createBudget — insert a budget row; maps trigger / unique errors to typed reasons.
 * period defaults to 'monthly' (the only supported period for V1).
 */
export async function createBudget(input: CreateBudgetInput): Promise<CreateBudgetResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) {
    return { ok: false, reason: 'error', message: 'Not signed in' }
  }

  const { data, error } = await supabase
    .from('budgets')
    .insert({
      user_id: user.id,
      category_id: input.category_id,
      amount_minor: input.amount_minor,
      currency: input.currency,
      alert_threshold_pct: input.alert_threshold_pct,
      period: 'monthly',
    })
    .select()
    .single()

  if (error) return mapInsertError(error)
  if (!data) return { ok: false, reason: 'error', message: 'No data returned' }

  return { ok: true, budget: data }
}

/**
 * updateBudget — patch an existing budget row by id.
 */
export async function updateBudget(
  id: string,
  patch: UpdateBudgetPatch
): Promise<UpdateBudgetResult> {
  const { data, error } = await supabase
    .from('budgets')
    .update(patch)
    .eq('id', id)
    .select()
    .single()

  if (error) return mapUpdateError(error)
  if (!data) return { ok: false, reason: 'error', message: 'No data returned' }

  return { ok: true, budget: data }
}

/**
 * deleteBudget — hard-delete a budget row by id.
 */
export async function deleteBudget(id: string): Promise<void> {
  const { error } = await supabase.from('budgets').delete().eq('id', id)
  if (error) {
    console.warn('[budgets] deleteBudget error:', error.message)
  }
}
