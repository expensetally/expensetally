import { addMinor } from './money'

export type BudgetLike = {
  id: string
  category_id: string | null
  amount_minor: bigint
  currency: string
  alert_threshold_pct: number
}

export type ExpenseLike = {
  category_id: string | null
  amount_minor: bigint
  currency: string
  spent_on: string
}

export type BudgetState = 'under' | 'approaching' | 'over'

export interface BudgetProgress {
  spentMinor: bigint
  limitMinor: bigint
  pct: number
  state: BudgetState
  remainingMinor: bigint
}

/**
 * Sum expenses that match a budget's category and currency.
 * - For overall budgets (category_id null): counts ALL same-currency expenses
 * - For per-category budgets: counts only expenses in that category
 */
export function spentForBudget(budget: BudgetLike, expenses: ExpenseLike[]): bigint {
  const filtered = expenses.filter((exp) => {
    // Currency must match
    if (exp.currency !== budget.currency) {
      return false
    }
    // If overall budget, include all same-currency expenses
    if (budget.category_id === null) {
      return true
    }
    // If per-category budget, include only matching category
    return exp.category_id === budget.category_id
  })

  return addMinor(...filtered.map((exp) => BigInt(exp.amount_minor)))
}

/**
 * Calculate budget progress: spent amount, limit, percentage, state, and remaining.
 * pct = floor(spent * 100 / limit) (0 if limit is 0)
 * state:
 *   - 'under' if pct < threshold
 *   - 'approaching' if threshold <= pct < 100
 *   - 'over' if pct >= 100
 * remaining can be negative
 */
export function budgetProgress(budget: BudgetLike, expenses: ExpenseLike[]): BudgetProgress {
  const spentMinor = spentForBudget(budget, expenses)
  const limitMinor = BigInt(budget.amount_minor)

  // Calculate pct via bigint division (floors automatically)
  const pct = limitMinor > 0n ? Number((spentMinor * 100n) / limitMinor) : 0

  // Determine state based on pct and threshold
  let state: BudgetState
  if (pct < budget.alert_threshold_pct) {
    state = 'under'
  } else if (pct < 100) {
    state = 'approaching'
  } else {
    state = 'over'
  }

  const remainingMinor = limitMinor - spentMinor

  return {
    spentMinor,
    limitMinor,
    pct,
    state,
    remainingMinor,
  }
}

/**
 * Helper to pad a month/day number to 2 digits.
 */
function pad(n: number): string {
  return String(n).padStart(2, '0')
}

/**
 * Return ISO date bounds for a month: [from, to) where:
 * - from = first day of the month (inclusive)
 * - to = first day of next month (exclusive)
 * e.g., monthRange(2026, 7) → { from: '2026-07-01', to: '2026-08-01' }
 * Handles year rollover for December (month 12).
 */
export function monthRange(year: number, month1to12: number): { from: string; to: string } {
  const from = `${year}-${pad(month1to12)}-01`

  // Calculate next month
  let nextMonth = month1to12 + 1
  let nextYear = year
  if (nextMonth > 12) {
    nextMonth = 1
    nextYear += 1
  }

  const to = `${nextYear}-${pad(nextMonth)}-01`

  return { from, to }
}

/**
 * Filter expenses to those within a date range.
 * Includes expenses on [from, to) — from inclusive, to exclusive.
 */
export function filterToMonth(
  expenses: ExpenseLike[],
  range: { from: string; to: string }
): ExpenseLike[] {
  return expenses.filter((exp) => exp.spent_on >= range.from && exp.spent_on < range.to)
}
