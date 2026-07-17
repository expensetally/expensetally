import { createClient } from 'npm:@supabase/supabase-js@2'
import { makeBankProvider } from '../_shared/plaid.ts'
import { classifyMatch, matchScore } from './_core/matching.ts'

const svc = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

async function provider() {
  const { data, error } = await svc.rpc('get_provider_creds')
  if (error || !data?.[0]) throw new Error('provider creds unavailable')
  const c = data[0]
  return makeBankProvider({ clientId: c.client_id, secret: c.secret, env: c.env })
}

function dueForSync(plan: string, lastSyncedAt: string | null, nowMs: number): boolean {
  if (!lastSyncedAt) return true
  const hours = (nowMs - new Date(lastSyncedAt).getTime()) / 3_600_000
  return plan === 'premium' ? hours >= 1 : hours >= 24
}

function addDays(iso: string, days: number): string {
  const d = new Date(`${iso}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

type TxnRow = {
  id: string
  merchant_name: string | null
  amount_minor: number
  currency: string
  posted_on: string
}

// Wire the matcher for one freshly-imported transaction (decision #1: attach).
async function matchTransaction(txn: TxnRow, userId: string) {
  const from = addDays(txn.posted_on, -14)
  const to = addDays(txn.posted_on, 14)
  const { data: candidates } = await svc
    .from('expenses')
    .select('id, merchant, amount_minor, currency, spent_on')
    .eq('user_id', userId)
    .eq('origin', 'receipt')
    .is('transaction_id', null)
    .eq('currency', txn.currency)
    .gte('spent_on', from)
    .lte('spent_on', to)

  const target = {
    merchant: txn.merchant_name ?? '',
    amountMinor: BigInt(txn.amount_minor),
    currency: txn.currency,
    date: txn.posted_on,
  }

  let best: { id: string; score: number } | null = null
  for (const c of candidates ?? []) {
    const score = matchScore(target, {
      merchant: c.merchant,
      amountMinor: BigInt(c.amount_minor),
      currency: c.currency,
      date: c.spent_on,
    })
    if (!best || score > best.score) best = { id: c.id, score }
  }

  const cls = best ? classifyMatch(best.score) : 'none'

  if (cls === 'auto' && best) {
    // Attach the transaction to the existing receipt-expense.
    await svc
      .from('expenses')
      .update({
        transaction_id: txn.id,
        origin: 'matched',
        match_confidence: best.score,
        matched_at: new Date().toISOString(),
      })
      .eq('id', best.id)
    await svc.from('match_proposals').insert({
      user_id: userId,
      expense_id: best.id,
      transaction_id: txn.id,
      kind: 'match',
      score: best.score,
      status: 'accepted',
      auto: true,
      resolved_at: new Date().toISOString(),
    })
    return
  }

  // propose or none → the transaction becomes its own expense.
  await svc.from('expenses').insert({
    user_id: userId,
    origin: 'transaction',
    transaction_id: txn.id,
    merchant: txn.merchant_name ?? '',
    amount_minor: txn.amount_minor,
    currency: txn.currency,
    spent_on: txn.posted_on,
    needs_review: false,
  })

  if (cls === 'propose' && best) {
    // Surface the candidate for the user to confirm (never silently guess).
    await svc.from('match_proposals').insert({
      user_id: userId,
      expense_id: best.id,
      transaction_id: txn.id,
      kind: 'match',
      score: best.score,
      status: 'proposed',
      auto: false,
    })
  }
}

async function syncConnection(conn: {
  id: string
  user_id: string
  vault_secret_id: string | null
  sync_cursor: string | null
  // deno-lint-ignore no-explicit-any
  bank: any
}) {
  if (!conn.vault_secret_id) return { imported: 0 }
  const { data: token } = await svc.rpc('get_connection_secret', { secret_id: conn.vault_secret_id })
  if (!token) return { imported: 0 }

  let cursor = conn.sync_cursor ?? undefined
  let imported = 0
  try {
    // Drain all pages this run.
    for (let guard = 0; guard < 20; guard++) {
      const page = await conn.bank.fetchTransactions({ accessToken: token, cursor })
      if (page.transactions.length > 0) {
        const rows = page.transactions.map(
          (t: {
            providerTransactionId: string
            amountMinor: number
            currency: string
            merchantName: string
            description: string
            postedOn: string
            pending: boolean
            raw: unknown
          }) => ({
            user_id: conn.user_id,
            bank_connection_id: conn.id,
            provider_transaction_id: t.providerTransactionId,
            amount_minor: t.amountMinor,
            currency: t.currency,
            merchant_name: t.merchantName,
            description: t.description,
            posted_on: t.postedOn,
            pending: t.pending,
            raw: t.raw,
          })
        )
        const { data: inserted } = await svc
          .from('transactions')
          .upsert(rows, { onConflict: 'bank_connection_id,provider_transaction_id', ignoreDuplicates: true })
          .select('id, merchant_name, amount_minor, currency, posted_on')
        for (const t of inserted ?? []) {
          await matchTransaction(t as TxnRow, conn.user_id)
          imported++
        }
      }
      cursor = page.cursor
      if (!page.hasMore) break
    }
    await svc
      .from('bank_connections')
      .update({ sync_cursor: cursor, last_synced_at: new Date().toISOString(), status: 'active' })
      .eq('id', conn.id)
    await svc.from('bank_connection_events').insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      event: 'sync',
      detail: { imported },
    })
    return { imported }
  } catch (e) {
    await svc.from('bank_connections').update({ status: 'error' }).eq('id', conn.id)
    await svc.from('bank_connection_events').insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      event: 'sync',
      detail: { error: e instanceof Error ? e.message : String(e) },
    })
    return { imported: 0, error: true }
  }
}

Deno.serve(async (req) => {
  const bank = await provider()
  const nowMs = Date.now()
  let body: { connection_id?: string } = {}
  try {
    body = await req.json()
  } catch { /* cron kick has no body */ }

  // Candidate connections: the kicked one, or all active ones due per plan.
  const q = svc
    .from('bank_connections')
    .select('id, user_id, vault_secret_id, sync_cursor, last_synced_at')
    .eq('status', 'active')
  const { data: conns } = body.connection_id ? await q.eq('id', body.connection_id) : await q

  let total = 0
  for (const c of conns ?? []) {
    if (!body.connection_id) {
      const { data: u } = await svc.from('users').select('plan').eq('id', c.user_id).maybeSingle()
      if (!dueForSync(u?.plan ?? 'free', c.last_synced_at, nowMs)) continue
    }
    const r = await syncConnection({ ...c, bank })
    total += r.imported
  }
  return Response.json({ synced: (conns ?? []).length, imported: total })
})
