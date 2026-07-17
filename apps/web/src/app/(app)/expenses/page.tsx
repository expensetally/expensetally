import { Suspense } from 'react'
import { PeriodPicker } from '@/components/period-picker'
import { ExpensesTable, type SortField, type SortDir } from '@/components/expenses-table'
import { resolvePeriod, fetchExpensesInRange, fetchHomeCurrency, fetchCategoriesMap } from '@/lib/queries'
import { createServerSupabase } from '@/lib/supabase/server'
import { Button, Badge } from '@/components/ui'
import type { Category } from '@expense-tally/core'

// ---------------------------------------------------------------------------
// Helper: count proposed duplicate proposals for the current user
// ---------------------------------------------------------------------------

async function fetchDuplicateCount(): Promise<number> {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return 0

  const { count, error } = await supabase
    .from('match_proposals')
    .select('id', { count: 'exact', head: true })
    .eq('kind', 'duplicate')
    .eq('status', 'proposed')
    .eq('user_id', user.id)

  if (error) return 0
  return count ?? 0
}

// ---------------------------------------------------------------------------
// Next 16: searchParams is a Promise
// ---------------------------------------------------------------------------
interface PageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

const ROW_CAP = 500

export default async function ExpensesPage({ searchParams }: PageProps) {
  const params = await searchParams
  const period = resolvePeriod(params, new Date())

  // Parse filters
  const categoryFilter = typeof params.category === 'string' ? params.category : ''
  const qFilter = typeof params.q === 'string' ? params.q.toLowerCase().trim() : ''

  // Parse sort
  const rawSort = typeof params.sort === 'string' ? params.sort : 'date-desc'
  const [sortFieldRaw, sortDirRaw] = rawSort.split('-')
  const sortField: SortField = sortFieldRaw === 'amount' ? 'amount' : 'date'
  const sortDir: SortDir = sortDirRaw === 'asc' ? 'asc' : 'desc'

  // Fetch data in parallel
  const [rawExpenses, currency, categoriesMap, allCategories, duplicateCount] = await Promise.all([
    fetchExpensesInRange(period.from, period.to),
    fetchHomeCurrency(),
    fetchCategoriesMap(),
    fetchAllCategories(),
    fetchDuplicateCount(),
  ])

  // Apply filters
  let expenses = rawExpenses
  if (categoryFilter) {
    expenses = expenses.filter((e) => e.category_id === categoryFilter)
  }
  if (qFilter) {
    expenses = expenses.filter((e) => e.merchant.toLowerCase().includes(qFilter))
  }

  const totalCount = expenses.length
  const capped = totalCount > ROW_CAP
  if (capped) {
    expenses = expenses.slice(0, ROW_CAP)
  }

  // Build export URL carrying current filters
  const exportParams = new URLSearchParams({ from: period.from, to: period.to })
  if (categoryFilter) exportParams.set('category', categoryFilter)
  if (qFilter) exportParams.set('q', qFilter)
  const exportHref = `/expenses/export?${exportParams.toString()}`

  // Build sort URL helper — preserves all current params, toggles direction
  function buildSortUrl(field: SortField): string {
    const p = new URLSearchParams()
    if (params.from && typeof params.from === 'string') p.set('from', params.from)
    if (params.to && typeof params.to === 'string') p.set('to', params.to)
    if (categoryFilter) p.set('category', categoryFilter)
    if (qFilter) p.set('q', qFilter)
    // Toggle direction if same field, default desc for new field
    const newDir: SortDir =
      field === sortField ? (sortDir === 'asc' ? 'desc' : 'asc') : 'desc'
    p.set('sort', `${field}-${newDir}`)
    return `/expenses?${p.toString()}`
  }

  // Build filter URLs
  function buildFilterUrl(overrides: Record<string, string>): string {
    const p = new URLSearchParams()
    if (params.from && typeof params.from === 'string') p.set('from', params.from)
    if (params.to && typeof params.to === 'string') p.set('to', params.to)
    if (categoryFilter) p.set('category', categoryFilter)
    if (qFilter) p.set('q', qFilter)
    rawSort !== 'date-desc' && p.set('sort', rawSort)
    for (const [k, v] of Object.entries(overrides)) {
      if (v) p.set(k, v)
      else p.delete(k)
    }
    return `/expenses?${p.toString()}`
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Page header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-black">Expenses</h1>
          <p className="text-sm text-muted-text">{period.label}</p>
        </div>
        <div className="flex items-center gap-3">
          {duplicateCount > 0 && (
            <a
              href="/expenses/duplicates"
              className="inline-flex items-center gap-2 rounded-pill bg-alert/15 px-5 py-2.5 text-sm font-semibold text-alert hover:bg-alert/25 transition-colors"
            >
              Possible duplicates
              <Badge variant="alert">{duplicateCount}</Badge>
            </a>
          )}
          <a
            href={exportHref}
            className="inline-flex items-center justify-center rounded-pill border border-border-input bg-cream px-5 h-10 text-sm font-semibold text-black hover:bg-white transition-colors"
            download
          >
            Download CSV
          </a>
        </div>
      </div>

      {/* Period picker */}
      <Suspense fallback={<div className="h-10 rounded-pill bg-cream animate-pulse w-72" />}>
        <PeriodPicker />
      </Suspense>

      {/* Filters row */}
      <form method="GET" action="/expenses" className="flex flex-wrap items-center gap-3">
        {/* Preserve period params */}
        {params.from && typeof params.from === 'string' && (
          <input type="hidden" name="from" value={params.from} />
        )}
        {params.to && typeof params.to === 'string' && (
          <input type="hidden" name="to" value={params.to} />
        )}
        {rawSort !== 'date-desc' && (
          <input type="hidden" name="sort" value={rawSort} />
        )}

        {/* Merchant search — styled with design tokens, native input for GET form */}
        <div className="flex items-center gap-2.5 rounded-pill bg-white border border-border px-4 py-2.5 min-w-[220px]">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-muted shrink-0" aria-hidden="true">
            <circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>
          </svg>
          <input
            type="search"
            name="q"
            defaultValue={qFilter}
            placeholder="Search merchant…"
            aria-label="Search by merchant name"
            className="flex-1 bg-transparent text-[14px] text-black placeholder:text-muted outline-none"
          />
        </div>

        {/* Category dropdown — native select styled with token classes */}
        <div className="relative flex items-center rounded-md bg-cream border border-border-input px-4 py-2.5">
          <select
            name="category"
            defaultValue={categoryFilter}
            aria-label="Filter by category"
            className="appearance-none bg-transparent text-[14px] pr-7 text-black outline-none cursor-pointer"
          >
            <option value="">All categories</option>
            {allCategories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}{cat.archived_at ? ' (archived)' : ''}
              </option>
            ))}
          </select>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="pointer-events-none absolute right-3 text-black" aria-hidden="true">
            <path d="m6 9 6 6 6-6"/>
          </svg>
        </div>

        <Button type="submit" variant="primary">
          Filter
        </Button>

        {(categoryFilter || qFilter) && (
          <a
            href={buildFilterUrl({ category: '', q: '' })}
            className="inline-flex items-center justify-center rounded-pill border border-border bg-cream px-5 h-10 text-sm text-muted-text hover:text-black transition-colors"
          >
            Clear filters
          </a>
        )}
      </form>

      {/* Row cap notice */}
      {capped && (
        <p className="text-sm text-muted-text bg-powder-blue rounded-lg px-4 py-2" role="status">
          Showing the first {ROW_CAP} of {totalCount} expenses. Use the date range to narrow your results, or download the CSV for the full set.
        </p>
      )}

      {/* Table */}
      <ExpensesTable
        expenses={expenses}
        categoriesMap={categoriesMap}
        currency={currency}
        sortField={sortField}
        sortDir={sortDir}
        buildSortUrl={buildSortUrl}
      />
    </div>
  )
}

// ---------------------------------------------------------------------------
// Helper: fetch all categories (active + archived) for the filter dropdown
// ---------------------------------------------------------------------------

async function fetchAllCategories(): Promise<Pick<Category, 'id' | 'name' | 'archived_at'>[]> {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase
    .from('categories')
    .select('id, name, archived_at')
    .order('name', { ascending: true })

  if (error) throw new Error(`fetchAllCategories: ${error.message}`)
  return (data ?? []) as Pick<Category, 'id' | 'name' | 'archived_at'>[]
}
