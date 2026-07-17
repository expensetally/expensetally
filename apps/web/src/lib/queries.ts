import { createServerSupabase } from '@/lib/supabase/server'
import type { Expense, Category, Budget, BudgetState } from '@expense-tally/core'
import { spentForBudget, budgetProgress } from '@expense-tally/core'

// ---------------------------------------------------------------------------
// Period resolution
// ---------------------------------------------------------------------------

export interface Period {
  from: string // YYYY-MM-DD inclusive
  to: string   // YYYY-MM-DD exclusive (first day of next period)
  label: string
}

/**
 * Resolve a {from, to} period from URL search params.
 * Falls back to the current calendar month derived from `now`.
 * `now` is passed in so callers control the clock (no Date.now() inside core,
 * but app-level code is fine with `new Date()`).
 */
export function resolvePeriod(
  searchParams: { from?: string; to?: string } | Record<string, string | string[] | undefined>,
  now: Date
): Period {
  const rawFrom = typeof searchParams.from === 'string' ? searchParams.from : undefined
  const rawTo = typeof searchParams.to === 'string' ? searchParams.to : undefined

  if (rawFrom && rawTo && /^\d{4}-\d{2}-\d{2}$/.test(rawFrom) && /^\d{4}-\d{2}-\d{2}$/.test(rawTo)) {
    return { from: rawFrom, to: rawTo, label: `${rawFrom} – ${rawTo}` }
  }

  // Default: current calendar month
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  const nextM = m === 12 ? 1 : m + 1
  const nextY = m === 12 ? y + 1 : y
  const to = `${nextY}-${String(nextM).padStart(2, '0')}-01`
  const label = now.toLocaleString('en-US', { month: 'long', year: 'numeric' })
  return { from, to, label }
}

// ---------------------------------------------------------------------------
// Data fetchers (all RLS-scoped via server client — no manual user_id filter)
// ---------------------------------------------------------------------------

/**
 * Fetch all expenses where spent_on is within [from, to).
 * RLS ensures only the authenticated user's rows are returned.
 */
export async function fetchExpensesInRange(from: string, to: string): Promise<Expense[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('expenses')
    .select('*')
    .gte('spent_on', from)
    .lt('spent_on', to)
    .order('spent_on', { ascending: false })

  if (error) throw new Error(`fetchExpensesInRange: ${error.message}`)
  return data ?? []
}

/**
 * Fetch the authenticated user's home currency (e.g. "USD").
 * Returns "USD" as a safe fallback if the profile row is missing.
 */
export async function fetchHomeCurrency(): Promise<string> {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error('fetchHomeCurrency: unauthenticated')

  const { data, error } = await supabase
    .from('users')
    .select('home_currency')
    .eq('id', user.id)
    .single()

  if (error) throw new Error(`fetchHomeCurrency: ${error.message}`)
  return (data as { home_currency: string } | null)?.home_currency ?? 'USD'
}

/**
 * Fetch all of the authenticated user's categories and return a map of id → name.
 * Archived categories are included so historical expenses still resolve.
 */
export async function fetchCategoriesMap(): Promise<Map<string, string>> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('categories')
    .select('id, name')

  if (error) throw new Error(`fetchCategoriesMap: ${error.message}`)

  const map = new Map<string, string>()
  for (const row of (data ?? []) as Pick<Category, 'id' | 'name'>[]) {
    map.set(row.id, row.name)
  }
  return map
}

// ---------------------------------------------------------------------------
// Budget fetchers
// ---------------------------------------------------------------------------

export interface BudgetRow {
  id: string
  category_id: string | null
  categoryName: string
  limitMinor: bigint
  spentMinor: bigint
  pct: number
  state: BudgetState
  currency: string
}

/**
 * Fetch the user's budgets and compute spend for the given period.
 * RLS-scoped. Uses core budget math (pure bigint). Returns [] if none.
 *
 * Adjustments from brief template:
 *  - DB column is `amount_minor` (not `limit_minor`) per database.types.ts
 *  - `spentForBudget(budget, expenses)` — budget is first arg per core API
 *  - `budgetProgress(budget, expenses)` returns a BudgetProgress object; we read `.pct`
 *  - Budget currency comes from `budget.currency` (no separate home-currency param needed)
 */
export async function fetchBudgetsWithSpend(period: Period): Promise<BudgetRow[]> {
  const supabase = await createServerSupabase()
  const [{ data: budgetData }, expenses, categoriesMap] = await Promise.all([
    supabase.from('budgets').select('*'),
    fetchExpensesInRange(period.from, period.to),
    fetchCategoriesMap(),
  ])
  const budgets = (budgetData ?? []) as Budget[]

  // Map DB expenses to the ExpenseLike shape that core functions expect
  const expenseLikes = expenses.map((e) => ({
    category_id: e.category_id ?? null,
    amount_minor: BigInt(e.amount_minor),
    currency: e.currency,
    spent_on: e.spent_on,
  }))

  return budgets.map((b) => {
    const budgetLike = {
      id: b.id,
      category_id: b.category_id ?? null,
      amount_minor: BigInt(b.amount_minor),
      currency: b.currency,
      alert_threshold_pct: b.alert_threshold_pct,
    }
    const progress = budgetProgress(budgetLike, expenseLikes)
    return {
      id: b.id,
      category_id: b.category_id ?? null,
      categoryName: b.category_id ? (categoriesMap.get(b.category_id) ?? 'Uncategorized') : 'Overall',
      limitMinor: progress.limitMinor,
      spentMinor: progress.spentMinor,
      pct: progress.pct,
      state: progress.state,
      currency: b.currency,
    }
  })
}
