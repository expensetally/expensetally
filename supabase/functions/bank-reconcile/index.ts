import { createClient } from 'npm:@supabase/supabase-js@2'
import { makeBankProvider } from '../_shared/plaid.ts'

const svc = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
const INACTIVITY_DAYS = 90

async function provider() {
  const { data, error } = await svc.rpc('get_provider_creds')
  if (error || !data?.[0]) throw new Error('provider creds unavailable')
  const c = data[0]
  return makeBankProvider({ clientId: c.client_id, secret: c.secret, env: c.env })
}

// Tear one connection down at the provider, then mark removed + drop the token.
// Idempotent: safe to re-run on an already-removed Item.
async function teardownOne(
  conn: { id: string; user_id: string; vault_secret_id: string | null; removal_reason: string | null },
  // deno-lint-ignore no-explicit-any
  bank: any
): Promise<boolean> {
  await svc.from('bank_connection_events').insert({
    user_id: conn.user_id,
    connection_id: conn.id,
    event: 'teardown_requested',
    detail: { reason: conn.removal_reason },
  })
  try {
    if (conn.vault_secret_id) {
      const { data: token } = await svc.rpc('get_connection_secret', { secret_id: conn.vault_secret_id })
      if (token) await bank.removeConnection(token) // provider /item/remove — stops billing
      await svc.rpc('delete_connection_secret', { secret_id: conn.vault_secret_id })
    }
    await svc
      .from('bank_connections')
      .update({ status: 'removed', removed_at: new Date().toISOString(), vault_secret_id: null })
      .eq('id', conn.id)
    await svc.from('bank_connection_events').insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      event: 'teardown_confirmed',
      detail: {},
    })
    return true
  } catch (e) {
    await svc.from('bank_connection_events').insert({
      user_id: conn.user_id,
      connection_id: conn.id,
      event: 'teardown_failed',
      detail: { error: e instanceof Error ? e.message : String(e) },
    })
    return false // stays pending_removal; retried next run
  }
}

Deno.serve(async () => {
  const bank = await provider()

  // 1. Decide teardowns cheaply in the DB (mark pending_removal).
  const { data: markedInactive } = await svc.rpc('mark_inactive_connections', { days: INACTIVITY_DAYS })
  const { data: markedOrphan } = await svc.rpc('mark_orphan_excess_connections')

  // 2. Execute every pending teardown at the provider.
  const { data: pending } = await svc
    .from('bank_connections')
    .select('id, user_id, vault_secret_id, removal_reason')
    .eq('status', 'pending_removal')

  let tornDown = 0
  let failed = 0
  for (const c of pending ?? []) {
    if (await teardownOne(c, bank)) tornDown++
    else failed++
  }

  return Response.json({
    marked_inactive: markedInactive ?? 0,
    marked_orphan: markedOrphan ?? 0,
    torn_down: tornDown,
    failed,
  })
})
