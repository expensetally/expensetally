import { addMinor } from './money'
import { normalizeMerchant } from './merchants'

export type DashExpense = {
  merchant: string
  amount_minor: bigint
  currency: string
  spent_on: string
  category_id: string | null
}

export interface SpendByCategory {
  category_id: string | null
  totalMinor: bigint
  pct: number
}

export interface SpendOverTimeBucket {
  bucket: string
  totalMinor: bigint
}

export interface TopMerchant {
  merchant: string
  count: number
  totalMinor: bigint
}

export interface PeriodTotals {
  homeTotalMinor: bigint
  otherCurrencyCount: number
}

/**
 * Group expenses by category and calculate percentages.
 * - Only includes home-currency expenses in totals
 * - Percentages are calculated as floor(spent * 100 / total)
 * - Results sorted by total descending
 */
export function spendByCategory(expenses: DashExpense[], homeCurrency: string): SpendByCategory[] {
  // Filter to home currency only
  const homeExpenses = expenses.filter((exp) => exp.currency === homeCurrency)

  // Group by category_id
  const grouped = new Map<string | null, bigint>()
  for (const exp of homeExpenses) {
    const key = exp.category_id
    const current = grouped.get(key) ?? 0n
    grouped.set(key, current + exp.amount_minor)
  }

  // Calculate total for percentage base
  const total = addMinor(...homeExpenses.map((exp) => exp.amount_minor))

  // Build results with percentages
  const results: SpendByCategory[] = []
  for (const [categoryId, totalMinor] of grouped) {
    const pct = total > 0n ? Number((totalMinor * 100n) / total) : 0
    results.push({ category_id: categoryId, totalMinor, pct })
  }

  // Sort by total descending
  results.sort((a, b) => (b.totalMinor > a.totalMinor ? 1 : -1))

  return results
}

/**
 * Bucket expenses by day or month with zero-fill across the range.
 * - Only includes home-currency expenses
 * - Fills empty buckets with 0 across the range
 * - Day buckets: YYYY-MM-DD
 * - Month buckets: YYYY-MM
 */
export function spendOverTime(
  expenses: DashExpense[],
  homeCurrency: string,
  granularity: 'day' | 'month',
  range: { from: string; to: string }
): SpendOverTimeBucket[] {
  // Filter to home currency and within range
  const filtered = expenses.filter(
    (exp) => exp.currency === homeCurrency && exp.spent_on >= range.from && exp.spent_on < range.to
  )

  // Group by bucket
  const grouped = new Map<string, bigint>()
  for (const exp of filtered) {
    const bucket = granularity === 'day' ? exp.spent_on : exp.spent_on.substring(0, 7)
    const current = grouped.get(bucket) ?? 0n
    grouped.set(bucket, current + exp.amount_minor)
  }

  // Generate all buckets in range with zero-fill
  const results: SpendOverTimeBucket[] = []

  if (granularity === 'day') {
    const fromParts = range.from.split('-').map(Number)
    const toParts = range.to.split('-').map(Number)
    const fromYear = fromParts[0]!
    const fromMonth = fromParts[1]!
    const fromDay = fromParts[2]!
    const toYear = toParts[0]!
    const toMonth = toParts[1]!
    const toDay = toParts[2]!

    let year = fromYear
    let month = fromMonth
    let day = fromDay

    // End condition: exclusive upper bound (same as range.to)
    while (
      year < toYear ||
      (year === toYear && month < toMonth) ||
      (year === toYear && month === toMonth && day < toDay)
    ) {
      const bucket = `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      const totalMinor = grouped.get(bucket) ?? 0n
      results.push({ bucket, totalMinor })

      // Advance by one day using calendar arithmetic (no Date→ISO round trip)
      day++
      const daysInMonth = new Date(year, month, 0).getDate()
      if (day > daysInMonth) {
        day = 1
        month++
        if (month > 12) {
          month = 1
          year++
        }
      }
    }
  } else {
    // Month granularity
    const fromParts = range.from.split('-').map(Number)
    const toParts = range.to.split('-').map(Number)
    const fromYear = fromParts[0]!
    const fromMonth = fromParts[1]!
    const toYear = toParts[0]!
    const toMonth = toParts[1]!

    let year = fromYear
    let month = fromMonth

    while (year < toYear || (year === toYear && month < toMonth)) {
      const bucket = `${year}-${String(month).padStart(2, '0')}`
      const totalMinor = grouped.get(bucket) ?? 0n
      results.push({ bucket, totalMinor })

      month++
      if (month > 12) {
        month = 1
        year++
      }
    }
  }

  return results
}

/**
 * Find top merchants by total spending.
 * - Normalizes merchant names before grouping
 * - Only includes home-currency expenses
 * - Sorted by total descending
 * - Limited by the `limit` parameter (default 5)
 */
export function topMerchants(
  expenses: DashExpense[],
  homeCurrency: string,
  limit = 5
): TopMerchant[] {
  // Filter to home currency
  const filtered = expenses.filter((exp) => exp.currency === homeCurrency)

  // Group by normalized merchant
  const grouped = new Map<string, { count: number; total: bigint }>()
  for (const exp of filtered) {
    const normalized = normalizeMerchant(exp.merchant)
    const current = grouped.get(normalized) ?? { count: 0, total: 0n }
    grouped.set(normalized, { count: current.count + 1, total: current.total + exp.amount_minor })
  }

  // Build results
  const results: TopMerchant[] = []
  for (const [merchant, { count, total }] of grouped) {
    results.push({ merchant, count, totalMinor: total })
  }

  // Sort by total descending
  results.sort((a, b) => (b.totalMinor > a.totalMinor ? 1 : -1))

  // Apply limit
  return results.slice(0, limit)
}

/**
 * Calculate period totals.
 * - Sums home-currency expenses in homeTotalMinor
 * - Counts distinct foreign-currency expenses in otherCurrencyCount
 */
export function periodTotals(expenses: DashExpense[], homeCurrency: string): PeriodTotals {
  let homeTotalMinor = 0n
  let otherCurrencyCount = 0

  for (const exp of expenses) {
    if (exp.currency === homeCurrency) {
      homeTotalMinor += exp.amount_minor
    } else {
      otherCurrencyCount++
    }
  }

  return { homeTotalMinor, otherCurrencyCount }
}

/**
 * Convert array of objects to RFC-4180-ish CSV.
 * - Quotes fields containing commas, quotes, or newlines
 * - Escapes quotes by doubling them
 * - Includes header row
 */
export function toCsv(
  data: Array<Record<string, unknown>>,
  columns: Array<{ key: string; label: string }>
): string {
  const lines: string[] = []

  // Add header
  const headerLine = columns.map((col) => escapeField(col.label)).join(',')
  lines.push(headerLine)

  // Add data rows
  for (const row of data) {
    const fields = columns.map((col) => {
      const value = row[col.key]
      const stringValue = value === null || value === undefined ? '' : String(value)
      return escapeField(stringValue)
    })
    lines.push(fields.join(','))
  }

  return lines.join('\n') + '\n'
}

/**
 * Escape a CSV field according to RFC-4180:
 * - If field contains comma, quote, or newline, quote the entire field
 * - Double any internal quotes
 */
function escapeField(field: string): string {
  if (field.includes(',') || field.includes('"') || field.includes('\n')) {
    return `"${field.replace(/"/g, '""')}"`
  }
  return field
}
