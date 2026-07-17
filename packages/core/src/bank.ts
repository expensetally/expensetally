import { minorUnitDigits } from './money'
import { Matchable } from './matching'

/**
 * Provider-neutral link session for initiating bank connection flow.
 */
export interface LinkSession {
  linkToken: string
  expiration?: string
}

/**
 * Represents an active bank connection with a provider.
 */
export interface Connection {
  providerItemId: string
  institutionId?: string
  institutionName?: string
  accessTokenRef: string
}

/**
 * Transaction as returned by provider's fetchTransactions.
 * All amounts in minor units (e.g., USD cents, JPY yen, BHD fils).
 */
export interface ProviderTransaction {
  providerTransactionId: string
  amountMinor: bigint
  currency: string
  merchantName: string
  description?: string
  postedOn: string // ISO date: YYYY-MM-DD
  pending: boolean
  raw: unknown
}

/**
 * Status of a provider connection.
 */
export type ConnectionStatus = 'active' | 'error' | 'removed'

/**
 * Provider-neutral interface for bank connection and transaction fetching.
 * Concrete implementations are adapters that live outside core; provider names must NOT appear in this file.
 */
export interface BankProvider {
  /**
   * Initiates a link session for the user.
   */
  createLinkSession(userId: string): Promise<LinkSession>

  /**
   * Exchanges a public token (from mobile/web flow) for a connection.
   */
  exchangePublicToken(publicToken: string): Promise<Connection>

  /**
   * Fetches transactions from a connection, with optional pagination cursor.
   */
  fetchTransactions(connection: {
    accessToken: string
    cursor?: string
  }): Promise<{ transactions: ProviderTransaction[]; cursor: string; hasMore: boolean }>

  /**
   * Removes a connection from the provider.
   */
  removeConnection(accessToken: string): Promise<void>

  /**
   * Gets current status of a connection.
   */
  getConnectionStatus(accessToken: string): Promise<ConnectionStatus>
}

/**
 * Converts a decimal amount (e.g., from a provider API) to minor units (bigint).
 * Uses minorUnitDigits to determine the scale for the currency.
 *
 * Sign convention: The caller (provider adapter) is responsible for normalizing
 * the sign (deposits positive, withdrawals negative). This function takes an
 * already-signed decimal and rounds to the nearest minor unit.
 *
 * Examples:
 *   decimalAmountToMinor(12.34, 'USD') -> 1234n  (12.34 * 100)
 *   decimalAmountToMinor(1200, 'JPY') -> 1200n    (1200 * 1, no decimal)
 *   decimalAmountToMinor(1.234, 'BHD') -> 1234n   (1.234 * 1000, 3 decimals)
 *   decimalAmountToMinor(-12.34, 'USD') -> -1234n (refund)
 */
export function decimalAmountToMinor(amount: number, currency: string): bigint {
  const digits = minorUnitDigits(currency)
  const multiplier = Math.pow(10, digits)
  const rounded = Math.round(amount * multiplier)
  return BigInt(rounded)
}

/**
 * Maps a provider transaction row to the Matchable shape for the matching engine.
 * Expects: merchant_name, amount_minor (as number), currency, posted_on (ISO date).
 * Returns: Matchable with merchant, amountMinor (bigint), currency, date.
 */
export function transactionToMatchable(t: {
  merchant_name: string
  amount_minor: number
  currency: string
  posted_on: string
}): Matchable {
  return {
    merchant: t.merchant_name,
    amountMinor: BigInt(t.amount_minor),
    currency: t.currency,
    date: t.posted_on,
  }
}

/**
 * Determines if a connection is due for sync based on plan and last sync time.
 * Free tier syncs every ≥24 hours; premium syncs every ≥1 hour.
 *
 * @param plan 'free' or 'premium'
 * @param lastSyncedAt ISO string or null (never synced)
 * @param now ISO string or Date object
 * @returns true if due for sync, false otherwise
 */
export function dueForSync(
  plan: 'free' | 'premium',
  lastSyncedAt: string | null,
  now: string | Date
): boolean {
  // Never synced -> always due
  if (lastSyncedAt === null) {
    return true
  }

  // Parse timestamps to milliseconds
  const nowMs = typeof now === 'string' ? new Date(now).getTime() : now.getTime()
  const lastMs = new Date(lastSyncedAt).getTime()

  // Calculate elapsed time in milliseconds
  const elapsedMs = nowMs - lastMs

  // Thresholds
  const freeThresholdMs = 24 * 60 * 60 * 1000 // 24 hours
  const premiumThresholdMs = 60 * 60 * 1000 // 1 hour

  if (plan === 'free') {
    return elapsedMs >= freeThresholdMs
  } else {
    return elapsedMs >= premiumThresholdMs
  }
}
