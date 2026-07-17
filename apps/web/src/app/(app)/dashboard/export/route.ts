import { NextRequest, NextResponse } from 'next/server'
import { createServerSupabase } from '@/lib/supabase/server'
import { fetchExpensesInRange, fetchCategoriesMap, resolvePeriod } from '@/lib/queries'
import { toCsv, minorUnitDigits } from '@expense-tally/core'

/**
 * GET /dashboard/export?from=YYYY-MM-DD&to=YYYY-MM-DD
 *
 * Returns the authenticated user's expenses in the requested period as a
 * CSV file (RFC-4180). Columns: date, merchant, category, amount, currency, origin.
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

  // Resolve period from query params
  const { searchParams } = request.nextUrl
  const rawParams = Object.fromEntries(searchParams.entries())
  const period = resolvePeriod(rawParams, new Date())

  // Fetch data (RLS-scoped)
  const [expenses, categoriesMap] = await Promise.all([
    fetchExpensesInRange(period.from, period.to),
    fetchCategoriesMap(),
  ])

  // Build CSV rows
  const rows = expenses.map((e) => {
    const digits = minorUnitDigits(e.currency)
    const divisor = BigInt(10 ** digits)
    const minor = BigInt(e.amount_minor)
    const whole = minor / divisor
    const frac = (minor % divisor).toString().padStart(digits, '0')
    const amountStr = digits > 0 ? `${whole}.${frac}` : `${whole}`
    return {
      date: e.spent_on,
      merchant: e.merchant,
      category: e.category_id ? (categoriesMap.get(e.category_id) ?? 'Uncategorized') : 'Uncategorized',
      amount: amountStr,
      currency: e.currency,
      origin: e.origin,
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

