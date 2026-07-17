import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { fetchExpensesInRange, fetchCategoriesMap, resolvePeriod } from '@/lib/queries'
import { toCsv, minorUnitDigits } from '@expense-tally/core'

/**
 * GET /expenses/export?from=YYYY-MM-DD&to=YYYY-MM-DD[&category=...][&q=...]
 *
 * Returns the authenticated user's filtered expenses as a CSV file.
 * Columns: date, merchant, category, amount, currency, origin, needs_review, notes.
 *
 * Guards: getUser() — unauthenticated requests get 401.
 * Data is RLS-scoped via createServerSupabase.
 */
export async function GET(request: NextRequest) {
  // Auth guard
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  // Parse query params
  const { searchParams } = request.nextUrl
  const rawParams = Object.fromEntries(searchParams.entries())
  const period = resolvePeriod(rawParams, new Date())

  const categoryFilter = searchParams.get('category') ?? ''
  const qFilter = (searchParams.get('q') ?? '').toLowerCase().trim()

  // Fetch data (RLS-scoped)
  const [expenses, categoriesMap] = await Promise.all([
    fetchExpensesInRange(period.from, period.to),
    fetchCategoriesMap(),
  ])

  // Apply the same filters as the list page
  let filtered = expenses
  if (categoryFilter) {
    filtered = filtered.filter((e) => e.category_id === categoryFilter)
  }
  if (qFilter) {
    filtered = filtered.filter((e) => e.merchant.toLowerCase().includes(qFilter))
  }

  // Build CSV rows
  const rows = filtered.map((e) => {
    const digits = minorUnitDigits(e.currency)
    const divisor = Math.pow(10, digits)
    return {
      date: e.spent_on,
      merchant: e.merchant,
      category: e.category_id ? (categoriesMap.get(e.category_id) ?? 'Uncategorized') : 'Uncategorized',
      amount: (e.amount_minor / divisor).toFixed(digits),
      currency: e.currency,
      origin: e.origin,
      needs_review: e.needs_review ? 'yes' : 'no',
      notes: e.notes ?? '',
    }
  })

  const columns = [
    { key: 'date', label: 'Date' },
    { key: 'merchant', label: 'Merchant' },
    { key: 'category', label: 'Category' },
    { key: 'amount', label: 'Amount' },
    { key: 'currency', label: 'Currency' },
    { key: 'origin', label: 'Origin' },
    { key: 'needs_review', label: 'Needs Review' },
    { key: 'notes', label: 'Notes' },
  ]

  const csv = toCsv(rows, columns)
  const filename = `expenses-${period.from}-${period.to}.csv`

  return new NextResponse(csv, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  })
}
