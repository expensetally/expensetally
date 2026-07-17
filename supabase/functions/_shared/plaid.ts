// THE ONLY place the bank provider is named. Implements the provider-neutral
// BankProvider contract (packages/core/src/bank.ts) against the Plaid API.
// Everything else — DB, mobile, bank-sync/bank-reconcile domain logic — stays
// provider-neutral.
import { decimalToMinor } from './money.ts'

export type ProviderCreds = { clientId: string; secret: string; env: string }

export type ProviderTransaction = {
  providerTransactionId: string
  amountMinor: number
  currency: string
  merchantName: string
  description: string
  postedOn: string
  pending: boolean
  raw: unknown
}

function baseUrl(env: string): string {
  if (env === 'production') return 'https://production.plaid.com'
  if (env === 'development') return 'https://development.plaid.com'
  return 'https://sandbox.plaid.com'
}

export function makeBankProvider(creds: ProviderCreds) {
  const base = baseUrl(creds.env)

  // deno-lint-ignore no-explicit-any
  async function call(path: string, body: Record<string, unknown>): Promise<any> {
    const res = await fetch(base + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ client_id: creds.clientId, secret: creds.secret, ...body }),
    })
    const json = await res.json()
    if (!res.ok) {
      throw new Error(
        `provider ${path} ${res.status}: ${json.error_code ?? ''} ${json.error_message ?? ''}`.trim()
      )
    }
    return json
  }

  return {
    async createLinkSession(
      userId: string
    ): Promise<{ linkToken: string; hostedLinkUrl?: string; expiration?: string }> {
      const j = await call('/link/token/create', {
        user: { client_user_id: userId },
        client_name: 'Expense Tally',
        products: ['transactions'],
        country_codes: ['US'],
        language: 'en',
        // Hosted link: the provider serves a full web flow we can open in a
        // browser — no native SDK / dev build required.
        hosted_link: {},
      })
      return { linkToken: j.link_token, hostedLinkUrl: j.hosted_link_url, expiration: j.expiration }
    },

    async exchangePublicToken(publicToken: string): Promise<{
      providerItemId: string
      accessToken: string
      institutionId?: string
      institutionName?: string
    }> {
      const ex = await call('/item/public_token/exchange', { public_token: publicToken })
      let institutionId: string | undefined
      let institutionName: string | undefined
      try {
        const item = await call('/item/get', { access_token: ex.access_token })
        institutionId = item.item?.institution_id
        if (institutionId) {
          const inst = await call('/institutions/get_by_id', {
            institution_id: institutionId,
            country_codes: ['US'],
          })
          institutionName = inst.institution?.name
        }
      } catch {
        // institution metadata is best-effort; the connection still works
      }
      return { providerItemId: ex.item_id, accessToken: ex.access_token, institutionId, institutionName }
    },

    async fetchTransactions(input: { accessToken: string; cursor?: string }): Promise<{
      transactions: ProviderTransaction[]
      cursor: string
      hasMore: boolean
    }> {
      const body: Record<string, unknown> = { access_token: input.accessToken }
      if (input.cursor) body.cursor = input.cursor
      const j = await call('/transactions/sync', body)
      // deno-lint-ignore no-explicit-any
      const transactions: ProviderTransaction[] = (j.added ?? []).map((t: any) => {
        const currency = t.iso_currency_code ?? t.unofficial_currency_code ?? 'USD'
        // Plaid: positive amount = money OUT of the account (a purchase). Our
        // expense amount_minor is positive for spend, so this maps directly.
        return {
          providerTransactionId: t.transaction_id,
          amountMinor: decimalToMinor(t.amount, currency),
          currency,
          merchantName: t.merchant_name ?? t.name ?? '',
          description: t.name ?? '',
          postedOn: t.date,
          pending: !!t.pending,
          raw: t,
        }
      })
      return { transactions, cursor: j.next_cursor, hasMore: !!j.has_more }
    },

    async removeConnection(accessToken: string): Promise<void> {
      // Idempotent: removing an already-removed Item returns an error we treat
      // as success (the goal — no live Item — is met either way).
      try {
        await call('/item/remove', { access_token: accessToken })
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e)
        if (!/ITEM_NOT_FOUND|INVALID_ACCESS_TOKEN/.test(msg)) throw e
      }
    },

    async getConnectionStatus(accessToken: string): Promise<'active' | 'removed'> {
      try {
        await call('/item/get', { access_token: accessToken })
        return 'active'
      } catch {
        return 'removed'
      }
    },
  }
}
