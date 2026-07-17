'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'
import { formatMinor } from '@expense-tally/core'
import { Badge, Button } from '@/components/ui'

// ---------------------------------------------------------------------------
// Origin label helper
// ---------------------------------------------------------------------------

const ORIGIN_LABELS: Record<string, string> = {
  receipt: 'Receipt',
  transaction: 'Bank transaction',
  matched: 'Receipt + bank match',
  manual: 'Manual entry',
}

function originLabel(origin: string): string {
  return ORIGIN_LABELS[origin] ?? origin
}

// ---------------------------------------------------------------------------
// Server actions
// ---------------------------------------------------------------------------

async function dismissDuplicate(proposalId: string) {
  'use server'
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const proposals = supabase.from('match_proposals') as any
  await proposals
    .update({ status: 'rejected', resolved_at: new Date().toISOString() })
    .eq('id', proposalId)
    .eq('user_id', user.id)

  revalidatePath('/expenses/duplicates')
  revalidatePath('/expenses')
}

async function removeDuplicate(duplicateExpenseId: string) {
  'use server'
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // DELETE the flagged duplicate expense — FK on-delete-cascade removes the proposal automatically
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const expenses = supabase.from('expenses') as any
  await expenses
    .delete()
    .eq('id', duplicateExpenseId)
    .eq('user_id', user.id)

  revalidatePath('/expenses/duplicates')
  revalidatePath('/expenses')
}

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

interface ProposalRow {
  id: string
  expense_id: string
  duplicate_expense_id: string
  score: number
}

interface ExpenseRow {
  id: string
  merchant: string
  amount_minor: number
  currency: string
  spent_on: string
  origin: string
}

interface DuplicatePair {
  proposal: ProposalRow
  original: ExpenseRow
  flagged: ExpenseRow
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function DuplicatesPage() {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // Fetch all proposed duplicate proposals for this user
  const { data: proposals, error: proposalsError } = await supabase
    .from('match_proposals')
    .select('id, expense_id, duplicate_expense_id, score')
    .eq('kind', 'duplicate')
    .eq('status', 'proposed')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  if (proposalsError) throw new Error(`DuplicatesPage: ${proposalsError.message}`)

  const rows = (proposals ?? []) as ProposalRow[]

  // For each proposal, fetch both expenses
  const pairs: DuplicatePair[] = []

  for (const proposal of rows) {
    if (!proposal.duplicate_expense_id) continue

    const [{ data: originalData }, { data: flaggedData }] = await Promise.all([
      supabase
        .from('expenses')
        .select('id, merchant, amount_minor, currency, spent_on, origin')
        .eq('id', proposal.expense_id)
        .eq('user_id', user.id)
        .single(),
      supabase
        .from('expenses')
        .select('id, merchant, amount_minor, currency, spent_on, origin')
        .eq('id', proposal.duplicate_expense_id)
        .eq('user_id', user.id)
        .single(),
    ])

    if (!originalData || !flaggedData) continue

    pairs.push({
      proposal,
      original: originalData as ExpenseRow,
      flagged: flaggedData as ExpenseRow,
    })
  }

  const dismissAction = async (proposalId: string, _formData: FormData) => {
    'use server'
    await dismissDuplicate(proposalId)
  }

  const removeAction = async (duplicateExpenseId: string, _formData: FormData) => {
    'use server'
    await removeDuplicate(duplicateExpenseId)
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      {/* Page header */}
      <div>
        <a
          href="/expenses"
          className="text-sm text-muted-text hover:text-black transition-colors"
        >
          ← Back to expenses
        </a>
        <h1 className="mt-2 text-2xl font-semibold text-black">Possible duplicates</h1>
        <p className="text-sm text-muted-text">
          Review expenses that look like they may have been recorded more than once.
        </p>
      </div>

      {/* Empty state */}
      {pairs.length === 0 && (
        <div className="rounded-card bg-white shadow-l1 px-6 py-10 text-center">
          <p className="text-black font-semibold">No possible duplicates</p>
          <p className="mt-1 text-sm text-muted-text">Your expenses look clean.</p>
        </div>
      )}

      {/* Duplicate cards */}
      {pairs.map(({ proposal, original, flagged }) => {
        const boundDismiss = dismissAction.bind(null, proposal.id)
        const boundRemove = removeAction.bind(null, flagged.id)
        const confidencePct = Math.round(proposal.score * 100)

        return (
          <article
            key={proposal.id}
            className="rounded-card bg-white shadow-l1 overflow-hidden"
            aria-label={`Possible duplicate: ${original.merchant}`}
          >
            {/* Card header */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-divider">
              <span className="text-xs font-semibold uppercase tracking-[0.04em] text-muted-text">
                Possible duplicate
              </span>
              <Badge variant="alert">{confidencePct}% match</Badge>
            </div>

            {/* Side-by-side comparison */}
            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-divider">
              {/* Original expense */}
              <div className="px-5 py-4 flex flex-col gap-1">
                <p className="text-xs font-semibold text-muted-text mb-1">Original (kept)</p>
                <p className="text-base font-semibold text-black">{original.merchant}</p>
                <p className="tabular-nums text-sm text-black">
                  {formatMinor(BigInt(original.amount_minor), original.currency)}
                  <span className="ml-1.5 text-xs text-muted-text">{original.currency}</span>
                </p>
                <p className="text-sm text-muted-text">{original.spent_on}</p>
                <p className="text-xs text-muted-text">{originLabel(original.origin)}</p>
              </div>

              {/* Flagged expense */}
              <div className="px-5 py-4 flex flex-col gap-1">
                <p className="text-xs font-semibold text-alert mb-1">
                  Possible duplicate
                </p>
                <p className="text-base font-semibold text-black">{flagged.merchant}</p>
                <p className="tabular-nums text-sm text-black">
                  {formatMinor(BigInt(flagged.amount_minor), flagged.currency)}
                  <span className="ml-1.5 text-xs text-muted-text">{flagged.currency}</span>
                </p>
                <p className="text-sm text-muted-text">{flagged.spent_on}</p>
                <p className="text-xs text-muted-text">{originLabel(flagged.origin)}</p>
              </div>
            </div>

            {/* Action row — preserve server actions exactly */}
            <div className="flex flex-wrap items-center gap-3 px-5 py-4 border-t border-divider">
              {/* Not a duplicate — update proposal to rejected */}
              <form action={boundDismiss}>
                <Button
                  type="submit"
                  variant="secondary"
                  aria-label={`Mark as not a duplicate: ${original.merchant}`}
                >
                  Not a duplicate
                </Button>
              </form>

              {/* Remove the duplicate — delete the flagged expense */}
              <form action={boundRemove}>
                <Button
                  type="submit"
                  variant="accent"
                  aria-label={`Remove the duplicate expense: ${flagged.merchant} on ${flagged.spent_on}`}
                >
                  Remove the duplicate
                </Button>
              </form>
            </div>
          </article>
        )
      })}
    </div>
  )
}
