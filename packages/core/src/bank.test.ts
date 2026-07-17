import { describe, it, expect } from 'vitest'
import {
  decimalAmountToMinor,
  transactionToMatchable,
  dueForSync,
} from './bank'

describe('decimalAmountToMinor', () => {
  it('converts decimal dollars to minor units (USD)', () => {
    expect(decimalAmountToMinor(12.34, 'USD')).toBe(1234n)
    expect(decimalAmountToMinor(0.05, 'USD')).toBe(5n)
    expect(decimalAmountToMinor(100, 'USD')).toBe(10000n)
  })

  it('handles JPY (0 decimal places)', () => {
    expect(decimalAmountToMinor(1200, 'JPY')).toBe(1200n)
    expect(decimalAmountToMinor(100.5, 'JPY')).toBe(101n) // rounds to nearest
  })

  it('handles BHD (3 decimal places)', () => {
    expect(decimalAmountToMinor(1.234, 'BHD')).toBe(1234n)
    expect(decimalAmountToMinor(1.2345, 'BHD')).toBe(1235n) // rounds up
  })

  it('rounds correctly (Math.round behavior)', () => {
    expect(decimalAmountToMinor(12.345, 'USD')).toBe(1235n) // rounds 1234.5 up
    expect(decimalAmountToMinor(12.344, 'USD')).toBe(1234n) // rounds down
  })

  it('handles zero', () => {
    expect(decimalAmountToMinor(0, 'USD')).toBe(0n)
  })

  it('handles negative amounts (refunds)', () => {
    expect(decimalAmountToMinor(-12.34, 'USD')).toBe(-1234n)
    expect(decimalAmountToMinor(-1.234, 'BHD')).toBe(-1234n)
  })

  it('case-insensitive currency codes', () => {
    expect(decimalAmountToMinor(1.234, 'bhd')).toBe(1234n)
    expect(decimalAmountToMinor(12.34, 'usd')).toBe(1234n)
  })
})

describe('transactionToMatchable', () => {
  it('maps provider transaction shape to Matchable', () => {
    const tx = {
      merchant_name: 'Acme Corp',
      amount_minor: 1234,
      currency: 'USD',
      posted_on: '2026-07-15',
    }
    const result = transactionToMatchable(tx)
    expect(result).toEqual({
      merchant: 'Acme Corp',
      amountMinor: 1234n,
      currency: 'USD',
      date: '2026-07-15',
    })
  })

  it('converts amount_minor number to bigint', () => {
    const tx = {
      merchant_name: 'Store',
      amount_minor: 9007199254740992, // beyond MAX_SAFE_INTEGER
      currency: 'USD',
      posted_on: '2026-07-15',
    }
    const result = transactionToMatchable(tx)
    expect(typeof result.amountMinor).toBe('bigint')
    expect(result.amountMinor).toBe(9007199254740992n)
  })

  it('preserves ISO date format', () => {
    const tx = {
      merchant_name: 'Test',
      amount_minor: 100,
      currency: 'USD',
      posted_on: '2025-12-31',
    }
    expect(transactionToMatchable(tx).date).toBe('2025-12-31')
  })
})

describe('dueForSync', () => {
  const baseTime = '2026-07-15T14:30:00Z'

  it('never-synced returns true', () => {
    expect(dueForSync('free', null, baseTime)).toBe(true)
    expect(dueForSync('premium', null, baseTime)).toBe(true)
  })

  it('free plan syncs after 24 hours', () => {
    // Exactly 24h ago
    const _24hAgo = '2026-07-14T14:30:00Z'
    expect(dueForSync('free', _24hAgo, baseTime)).toBe(true)

    // 23h 59m 59s ago (just under 24h)
    const _23h59mAgo = '2026-07-14T14:30:01Z'
    expect(dueForSync('free', _23h59mAgo, baseTime)).toBe(false)

    // 24h 1m ago (just over 24h)
    const _24h1mAgo = '2026-07-14T14:29:00Z'
    expect(dueForSync('free', _24h1mAgo, baseTime)).toBe(true)

    // Very old
    const veryOld = '2026-01-01T00:00:00Z'
    expect(dueForSync('free', veryOld, baseTime)).toBe(true)
  })

  it('premium plan syncs after 1 hour', () => {
    // Exactly 1h ago
    const _1hAgo = '2026-07-15T13:30:00Z'
    expect(dueForSync('premium', _1hAgo, baseTime)).toBe(true)

    // 59m 59s ago (just under 1h)
    const _59m59sAgo = '2026-07-15T13:30:01Z'
    expect(dueForSync('premium', _59m59sAgo, baseTime)).toBe(false)

    // 1h 1m ago (just over 1h)
    const _1h1mAgo = '2026-07-15T13:29:00Z'
    expect(dueForSync('premium', _1h1mAgo, baseTime)).toBe(true)
  })

  it('handles Date objects for now parameter', () => {
    const now = new Date('2026-07-15T14:30:00Z')
    const _24hAgo = '2026-07-14T14:30:00Z'
    expect(dueForSync('free', _24hAgo, now)).toBe(true)

    const _1hAgo = '2026-07-15T13:30:00Z'
    expect(dueForSync('premium', _1hAgo, now)).toBe(true)
  })

  it('zero elapsed time not due', () => {
    expect(dueForSync('free', baseTime, baseTime)).toBe(false)
    expect(dueForSync('premium', baseTime, baseTime)).toBe(false)
  })
})
