import Link from 'next/link'
import { formatMinor } from '@expense-tally/core'
import type { Expense } from '@expense-tally/core'
import { DataTable } from '@/components/ui'
import { Badge } from '@/components/ui'

// ---------------------------------------------------------------------------
// Origin badge — maps origin to Badge variant + label
// ---------------------------------------------------------------------------
//   receipt     → positive (green) — confirmed receipt capture
//   transaction → black           — raw bank transaction
//   matched     → accent (lime)   — receipt + bank reconciled
//   manual      → tooltip (white) — user-entered
// ---------------------------------------------------------------------------

const ORIGIN_LABELS: Record<string, string> = {
  receipt: 'Receipt',
  transaction: 'Bank',
  matched: 'Matched',
  manual: 'Manual',
}

function OriginBadge({ origin }: { origin: string }) {
  const label = ORIGIN_LABELS[origin] ?? origin

  // Map origin to a Badge variant (positive/black) or fall back to a styled span
  // for variants the Badge component doesn't cover natively (matched → lime accent,
  // manual → secondary / muted). We use token classes only (no raw hex).
  if (origin === 'receipt') {
    return <Badge variant="positive">{label}</Badge>
  }
  if (origin === 'transaction') {
    return <Badge variant="black">{label}</Badge>
  }
  if (origin === 'matched') {
    // lime-accent pill — use token color class directly
    return (
      <span className="inline-flex items-center rounded-pill px-3 py-1 text-[13px] font-semibold bg-lime text-black">
        {label}
      </span>
    )
  }
  // manual or unknown — secondary / muted outline pill
  return (
    <span className="inline-flex items-center rounded-pill px-3 py-1 text-[13px] font-semibold border border-border text-muted-text bg-cream">
      {label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Sort helpers
// ---------------------------------------------------------------------------

export type SortField = 'date' | 'amount'
export type SortDir = 'asc' | 'desc'

function sortExpenses(expenses: Expense[], sortField: SortField, sortDir: SortDir): Expense[] {
  return [...expenses].sort((a, b) => {
    let cmp = 0
    if (sortField === 'date') {
      cmp = a.spent_on.localeCompare(b.spent_on)
    } else {
      cmp = a.amount_minor - b.amount_minor
    }
    return sortDir === 'asc' ? cmp : -cmp
  })
}

function SortIcon({ field, currentField, currentDir }: { field: SortField; currentField: SortField; currentDir: SortDir }) {
  if (field !== currentField) return <span className="ml-1 text-muted opacity-40" aria-hidden>↕</span>
  return <span className="ml-1 text-black" aria-hidden>{currentDir === 'asc' ? '↑' : '↓'}</span>
}

// ---------------------------------------------------------------------------
// Main component — purely presentational, receives sorted/filtered expenses
// ---------------------------------------------------------------------------

interface ExpensesTableProps {
  expenses: Expense[]
  categoriesMap: Map<string, string>
  currency: string
  sortField: SortField
  sortDir: SortDir
  /** Base URL (including existing non-sort params) to build sort links against */
  buildSortUrl: (field: SortField) => string
}

export function ExpensesTable({
  expenses,
  categoriesMap,
  currency,
  sortField,
  sortDir,
  buildSortUrl,
}: ExpensesTableProps) {
  const sorted = sortExpenses(expenses, sortField, sortDir)

  if (sorted.length === 0) {
    return (
      <div className="mt-4 flex flex-col items-center gap-3 rounded-card bg-cream px-8 py-16 text-center">
        <p className="text-lg font-medium text-black">No expenses found</p>
        <p className="text-sm text-muted-text max-w-sm">
          Try adjusting the date range, category, or search term.
        </p>
      </div>
    )
  }

  // Column definitions — headers include sort links where applicable
  const columns = [
    {
      key: 'date',
      header: (
        <Link
          href={buildSortUrl('date')}
          className="inline-flex items-center hover:text-black transition-colors"
          aria-label={`Sort by date${sortField === 'date' ? (sortDir === 'asc' ? ', currently ascending' : ', currently descending') : ''}`}
        >
          Date
          <SortIcon field="date" currentField={sortField} currentDir={sortDir} />
        </Link>
      ),
      render: (expense: Expense) => (
        <Link href={`/expenses/${expense.id}`} className="block tabular-nums text-muted-text hover:text-black transition-colors">
          {expense.spent_on}
        </Link>
      ),
    },
    {
      key: 'merchant',
      header: 'Merchant',
      render: (expense: Expense) => (
        <Link href={`/expenses/${expense.id}`} className="block font-medium text-black hover:underline">
          {expense.merchant}
        </Link>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (expense: Expense) => {
        const categoryName = expense.category_id
          ? (categoriesMap.get(expense.category_id) ?? 'Uncategorized')
          : 'Uncategorized'
        return (
          <Link href={`/expenses/${expense.id}`} className="block text-muted-text hover:text-black transition-colors">
            {categoryName}
          </Link>
        )
      },
    },
    {
      key: 'amount',
      header: (
        <Link
          href={buildSortUrl('amount')}
          className="inline-flex items-center justify-end hover:text-black transition-colors"
          aria-label={`Sort by amount${sortField === 'amount' ? (sortDir === 'asc' ? ', currently ascending' : ', currently descending') : ''}`}
        >
          Amount
          <SortIcon field="amount" currentField={sortField} currentDir={sortDir} />
        </Link>
      ),
      align: 'right' as const,
      render: (expense: Expense) => (
        <Link href={`/expenses/${expense.id}`} className="block tabular-nums text-black hover:underline text-right">
          {formatMinor(BigInt(expense.amount_minor), currency)}
        </Link>
      ),
    },
    {
      key: 'origin',
      header: 'Origin',
      render: (expense: Expense) => (
        <Link href={`/expenses/${expense.id}`} className="block">
          <OriginBadge origin={expense.origin} />
        </Link>
      ),
    },
    {
      key: 'review',
      header: <span className="sr-only">Needs review</span>,
      render: (expense: Expense) =>
        expense.needs_review ? (
          <Link
            href={`/expenses/${expense.id}`}
            className="inline-flex items-center rounded-pill bg-alert/15 px-2.5 py-0.5 text-xs font-semibold text-alert"
            aria-label="Needs review"
            title="Needs review"
          >
            !
          </Link>
        ) : null,
    },
  ]

  return (
    <DataTable
      columns={columns}
      rows={sorted}
      rowKey={(expense) => expense.id}
    />
  )
}
