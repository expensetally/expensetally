import { createClient } from 'npm:@supabase/supabase-js@2'
import { findDuplicatePairs, type DupExpense } from './_core/dup.ts'

const svc = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

// Real-spend expenses the user entered (receipt-vs-receipt accuracy, §10).
// Excludes 'transaction' origin (bank-side; matched separately).
const CHECKED_ORIGINS = ['receipt', 'matched', 'manual']

async function detectForUser(userId: string): Promise<number> {
  const { data: rows } = await svc
    .from('expenses')
    .select('id, created_at, merchant, amount_minor, currency, spent_on, origin')
    .eq('user_id', userId)
    .in('origin', CHECKED_ORIGINS)
  if (!rows || rows.length < 2) return 0

  const expenses: DupExpense[] = rows.map((e) => ({
    id: e.id,
    createdAt: e.created_at,
    merchant: e.merchant ?? '',
    amountMinor: BigInt(e.amount_minor),
    currency: e.currency,
    date: e.spent_on,
  }))

  const pairs = findDuplicatePairs(expenses)
  if (pairs.length === 0) return 0

  // Skip pairs already flagged (any status — a dismissed dup must NOT re-flag).
  const { data: existing } = await svc
    .from('match_proposals')
    .select('expense_id, duplicate_expense_id')
    .eq('user_id', userId)
    .eq('kind', 'duplicate')
  const seen = new Set((existing ?? []).map((p) => `${p.expense_id}|${p.duplicate_expense_id}`))

  const toInsert = pairs
    .filter((p) => !seen.has(`${p.expenseId}|${p.duplicateExpenseId}`))
    .map((p) => ({
      user_id: userId,
      expense_id: p.expenseId,
      duplicate_expense_id: p.duplicateExpenseId,
      kind: 'duplicate',
      score: p.score,
      status: 'proposed',
      auto: true,
    }))

  if (toInsert.length > 0) await svc.from('match_proposals').insert(toInsert)
  return toInsert.length
}

Deno.serve(async (req) => {
  let body: { user_id?: string } = {}
  try {
    body = await req.json()
  } catch { /* cron sweep has no body */ }

  let flagged = 0
  if (body.user_id) {
    flagged = await detectForUser(body.user_id)
  } else {
    // Sweep: every user who has any expenses. Low volume; fine for a daily cron.
    const { data: users } = await svc.from('expenses').select('user_id')
    const uniq = [...new Set((users ?? []).map((u) => u.user_id))]
    for (const uid of uniq) flagged += await detectForUser(uid)
  }
  return Response.json({ flagged })
})
