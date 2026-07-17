import { createClient } from 'npm:@supabase/supabase-js@2'
import { makeBankProvider } from '../_shared/plaid.ts'

const SUPABASE_URL = Deno.env.get('SUPABASE_URL')!
const SERVICE_KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
const ANON_KEY = Deno.env.get('SUPABASE_ANON_KEY')!

// Service-role client for privileged work (Vault, connection writes). Never
// exposes access tokens to the caller.
const svc = createClient(SUPABASE_URL, SERVICE_KEY)

async function currentUser(req: Request): Promise<{ id: string } | null> {
  const authHeader = req.headers.get('Authorization') ?? ''
  const asUser = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
  })
  const { data } = await asUser.auth.getUser()
  return data.user ? { id: data.user.id } : null
}

async function provider() {
  const { data, error } = await svc.rpc('get_provider_creds')
  if (error || !data || !data[0]) throw new Error('provider creds unavailable')
  const c = data[0]
  return makeBankProvider({ clientId: c.client_id, secret: c.secret, env: c.env })
}

Deno.serve(async (req) => {
  const user = await currentUser(req)
  if (!user) return Response.json({ error: 'unauthorized' }, { status: 401 })

  let body: { action?: string; public_token?: string; connection_id?: string }
  try {
    body = await req.json()
  } catch {
    return Response.json({ error: 'bad request' }, { status: 400 })
  }

  try {
    const bank = await provider()

    if (body.action === 'create_link_token') {
      const session = await bank.createLinkSession(user.id)
      return Response.json({
        link_token: session.linkToken,
        hosted_link_url: session.hostedLinkUrl,
        expiration: session.expiration,
      })
    }

    if (body.action === 'exchange') {
      if (!body.public_token) return Response.json({ error: 'public_token required' }, { status: 400 })
      const conn = await bank.exchangePublicToken(body.public_token)

      // Store the access token in Vault (never returned to the client).
      const { data: secretId, error: secErr } = await svc.rpc('store_connection_secret', {
        secret_value: conn.accessToken,
        secret_name: `bank_access_${conn.providerItemId}`,
      })
      if (secErr) {
        // Could not persist the token — remove the just-created Item so it can't
        // orphan and bill us.
        await bank.removeConnection(conn.accessToken)
        return Response.json({ error: 'could not store connection' }, { status: 500 })
      }

      const { data: row, error: insErr } = await svc
        .from('bank_connections')
        .insert({
          user_id: user.id,
          provider: 'plaid',
          provider_item_id: conn.providerItemId,
          vault_secret_id: secretId,
          institution_id: conn.institutionId ?? null,
          institution_name: conn.institutionName ?? null,
          status: 'active',
        })
        .select('id')
        .single()

      if (insErr) {
        // Insert rejected (e.g. the free one-connection trigger). Roll BACK the
        // provider Item + the Vault secret so nothing lingers to bill us.
        await bank.removeConnection(conn.accessToken)
        await svc.rpc('delete_connection_secret', { secret_id: secretId })
        const planLimited = /PLAN_LIMIT/.test(insErr.message)
        return Response.json(
          {
            error: planLimited ? 'plan_limit' : 'insert_failed',
            message: planLimited
              ? 'Your plan includes one connected account. Upgrade to add more.'
              : insErr.message,
          },
          { status: planLimited ? 409 : 500 }
        )
      }

      // Kick the sync worker for this new connection (best-effort).
      svc.functions.invoke('bank-sync', { body: { connection_id: row.id } }).catch(() => {})
      return Response.json({ connection_id: row.id, status: 'active' })
    }

    if (body.action === 'disconnect') {
      if (!body.connection_id) return Response.json({ error: 'connection_id required' }, { status: 400 })
      // Verify ownership before marking for teardown.
      const { data: conn } = await svc
        .from('bank_connections')
        .select('id, status')
        .eq('id', body.connection_id)
        .eq('user_id', user.id)
        .maybeSingle()
      if (!conn) return Response.json({ error: 'not found' }, { status: 404 })

      await svc
        .from('bank_connections')
        .update({ status: 'pending_removal', removal_reason: 'user_disconnect' })
        .eq('id', conn.id)
      // The reconcile worker does the actual provider removal (idempotent).
      svc.functions.invoke('bank-reconcile', { body: { source: 'disconnect' } }).catch(() => {})
      return Response.json({ status: 'pending_removal' })
    }

    return Response.json({ error: 'unknown action' }, { status: 400 })
  } catch (e) {
    console.error(`bank-link: ${e instanceof Error ? e.message : e}`)
    return Response.json({ error: 'internal error' }, { status: 500 })
  }
})
