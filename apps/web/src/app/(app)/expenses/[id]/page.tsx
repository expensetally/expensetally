import { notFound, redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'
import { formatMinor } from '@expense-tally/core'
import { Badge, Button } from '@/components/ui'
import type { Category, Expense, Transaction, Receipt } from '@expense-tally/core'

// ---------------------------------------------------------------------------
// Next 16: params is a Promise
// ---------------------------------------------------------------------------
interface PageProps {
  params: Promise<{ id: string }>
}

// ---------------------------------------------------------------------------
// Server actions
// ---------------------------------------------------------------------------

async function updateCategory(expenseId: string, formData: FormData) {
  'use server'
  const categoryId = formData.get('category_id')
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expensesTable = supabase.from('expenses') as any
  await expensesTable
    .update({ category_id: categoryId ? String(categoryId) : null, updated_at: new Date().toISOString() })
    .eq('id', expenseId)
    .eq('user_id', user.id)

  revalidatePath(`/expenses/${expenseId}`)
}

async function updateNotes(expenseId: string, formData: FormData) {
  'use server'
  const notes = formData.get('notes')
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expensesTable2 = supabase.from('expenses') as any
  await expensesTable2
    .update({ notes: notes ? String(notes) : null, updated_at: new Date().toISOString() })
    .eq('id', expenseId)
    .eq('user_id', user.id)

  revalidatePath(`/expenses/${expenseId}`)
}

// ---------------------------------------------------------------------------
// Origin label
// ---------------------------------------------------------------------------

const ORIGIN_LABELS: Record<string, string> = {
  receipt: 'Receipt',
  transaction: 'Bank transaction',
  matched: 'Receipt + bank match',
  manual: 'Manual entry',
}

// Origin → Badge variant mapping (same logic as expenses-table OriginBadge)
function OriginBadge({ origin }: { origin: string }) {
  const label = ORIGIN_LABELS[origin] ?? origin
  if (origin === 'receipt') return <Badge variant="positive">{label}</Badge>
  if (origin === 'transaction') return <Badge variant="black">{label}</Badge>
  if (origin === 'matched') {
    return (
      <span className="inline-flex items-center rounded-pill px-3 py-1 text-[13px] font-semibold bg-lime text-black">
        {label}
      </span>
    )
  }
  return (
    <span className="inline-flex items-center rounded-pill px-3 py-1 text-[13px] font-semibold border border-border text-muted-text bg-cream">
      {label}
    </span>
  )
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function ExpenseDetailPage({ params }: PageProps) {
  const { id } = await params

  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // Fetch the expense (RLS ensures ownership)
  const { data: expense, error } = await supabase
    .from('expenses')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !expense) notFound()

  const e = expense as Expense

  // Fetch categories for the edit dropdown
  const { data: categoriesData } = await supabase
    .from('categories')
    .select('id, name, archived_at')
    .order('name', { ascending: true })

  const categories = (categoriesData ?? []) as Pick<Category, 'id' | 'name' | 'archived_at'>[]

  // Fetch receipt if applicable
  let receiptSignedUrl: string | null = null
  let receipt: Receipt | null = null
  if (e.receipt_id && (e.origin === 'receipt' || e.origin === 'matched')) {
    const { data: receiptRow } = await supabase
      .from('receipts')
      .select('*')
      .eq('id', e.receipt_id)
      .single()

    if (receiptRow) {
      receipt = receiptRow as Receipt
      const { data: signed } = await supabase.storage
        .from('receipts')
        .createSignedUrl(receipt.storage_path, 300)
      receiptSignedUrl = signed?.signedUrl ?? null
    }
  }

  // Fetch matched transaction if applicable
  let transaction: Transaction | null = null
  if (e.transaction_id && (e.origin === 'transaction' || e.origin === 'matched')) {
    const { data: txRow } = await supabase
      .from('transactions')
      .select('*')
      .eq('id', e.transaction_id)
      .single()
    if (txRow) transaction = txRow as Transaction
  }

  // Bind server actions to this expense id
  const updateCategoryForExpense = updateCategory.bind(null, e.id)
  const updateNotesForExpense = updateNotes.bind(null, e.id)

  return (
    <div className="flex flex-col gap-6 max-w-2xl">
      {/* Back link + heading */}
      <div>
        <a
          href="/expenses"
          className="text-sm text-muted-text hover:text-black transition-colors"
        >
          ← Back to expenses
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-black">{e.merchant}</h1>
        <p className="text-sm text-muted-text">{e.spent_on}</p>
      </div>

      {/* Receipt image */}
      {receiptSignedUrl && (
        <div className="rounded-card overflow-hidden bg-white p-4 shadow-l1">
          <p className="mb-3 text-xs font-semibold text-muted-text">Receipt image</p>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={receiptSignedUrl}
            alt={`Receipt for ${e.merchant}`}
            className="max-w-full rounded-lg object-contain max-h-[500px] mx-auto block"
          />
        </div>
      )}

      {/* Core fields */}
      <div className="rounded-card bg-white shadow-l1 divide-y divide-divider">
        <FieldRow label="Amount">
          <span className="tabular-nums text-black font-semibold">
            {formatMinor(BigInt(e.amount_minor), e.currency)}
          </span>
          {e.currency && (
            <span className="ml-2 text-xs text-muted-text">{e.currency}</span>
          )}
        </FieldRow>

        <FieldRow label="Date">{e.spent_on}</FieldRow>

        <FieldRow label="Origin">
          <OriginBadge origin={e.origin} />
        </FieldRow>

        {e.needs_review && (
          <FieldRow label="Status">
            <Badge variant="alert">Needs review</Badge>
          </FieldRow>
        )}

        {e.billable && (
          <FieldRow label="Billable">
            <span className="text-black">Yes</span>
          </FieldRow>
        )}

        {e.reimbursable && (
          <FieldRow label="Reimbursable">
            <span className="text-black">Yes</span>
          </FieldRow>
        )}

        {e.tags && e.tags.length > 0 && (
          <FieldRow label="Tags">
            <div className="flex flex-wrap gap-1.5">
              {e.tags.map((tag) => (
                <span
                  key={tag}
                  className="rounded-pill bg-cream px-3 py-0.5 text-xs font-medium text-black"
                >
                  {tag}
                </span>
              ))}
            </div>
          </FieldRow>
        )}

        {/* Sync status placeholder (Phase 4A wires this) */}
        <FieldRow label="Sync status">
          <span className="text-sm text-muted-text">Not synced</span>
        </FieldRow>
      </div>

      {/* Category edit */}
      <div className="rounded-card bg-white shadow-l1 p-5">
        <h2 className="text-sm font-semibold text-muted-text mb-3">Category</h2>
        <form action={updateCategoryForExpense} className="flex items-center gap-3">
          <div className="relative flex flex-1 items-center rounded-md bg-cream border border-border-input px-4 py-2.5">
            <select
              name="category_id"
              defaultValue={e.category_id ?? ''}
              aria-label="Expense category"
              className="appearance-none w-full bg-transparent text-[14px] pr-7 text-black outline-none cursor-pointer"
            >
              <option value="">Uncategorized</option>
              {categories.map((cat) => (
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
            Save
          </Button>
        </form>
      </div>

      {/* Notes edit */}
      <div className="rounded-card bg-white shadow-l1 p-5">
        <h2 className="text-sm font-semibold text-muted-text mb-3">Notes</h2>
        <form action={updateNotesForExpense} className="flex flex-col gap-3">
          <textarea
            name="notes"
            defaultValue={e.notes ?? ''}
            rows={3}
            aria-label="Expense notes"
            placeholder="Add a note…"
            className="w-full rounded-lg bg-cream border border-border-input px-4 py-3 text-sm text-black placeholder:text-muted outline-none focus:ring-2 focus:ring-lime resize-none"
          />
          <div className="flex justify-end">
            <Button type="submit" variant="primary">
              Save notes
            </Button>
          </div>
        </form>
      </div>

      {/* Matched transaction info */}
      {transaction && (
        <div className="rounded-card bg-white shadow-l1 p-5">
          <h2 className="text-sm font-semibold text-muted-text mb-3">Matched bank transaction</h2>
          <div className="divide-y divide-divider">
            {transaction.merchant_name && (
              <FieldRowCompact label="Merchant">{transaction.merchant_name}</FieldRowCompact>
            )}
            <FieldRowCompact label="Posted on">{transaction.posted_on}</FieldRowCompact>
            <FieldRowCompact label="Amount">
              <span className="tabular-nums">
                {formatMinor(BigInt(transaction.amount_minor), transaction.currency)}
              </span>
              <span className="ml-2 text-xs text-muted-text">{transaction.currency}</span>
            </FieldRowCompact>
            {transaction.description && (
              <FieldRowCompact label="Description">{transaction.description}</FieldRowCompact>
            )}
            {e.match_confidence !== null && e.match_confidence !== undefined && (
              <FieldRowCompact label="Match confidence">
                {Math.round(e.match_confidence * 100)}%
              </FieldRowCompact>
            )}
          </div>
        </div>
      )}

      {/* Receipt metadata */}
      {receipt && (
        <div className="rounded-card bg-white shadow-l1 p-5">
          <h2 className="text-sm font-semibold text-muted-text mb-3">Receipt details</h2>
          <div className="divide-y divide-divider">
            <FieldRowCompact label="Channel">{receipt.channel}</FieldRowCompact>
            <FieldRowCompact label="Captured">
              {new Date(receipt.captured_at).toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'short',
                day: 'numeric',
              })}
            </FieldRowCompact>
            <FieldRowCompact label="Extraction">
              {receipt.extraction_status}
            </FieldRowCompact>
          </div>
        </div>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Layout sub-components
// ---------------------------------------------------------------------------

function FieldRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-start gap-4 px-5 py-3">
      <dt className="w-32 shrink-0 text-sm text-muted-text">{label}</dt>
      <dd className="flex-1 text-sm text-black">{children}</dd>
    </div>
  )
}

function FieldRowCompact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 py-2">
      <dt className="w-32 shrink-0 text-xs text-muted-text">{label}</dt>
      <dd className="flex-1 text-sm text-black">{children}</dd>
    </div>
  )
}
