import { describe, it, expect } from 'vitest'
import { findDuplicatePairs } from './duplicates'
import type { DupExpense } from './duplicates'

describe('findDuplicatePairs', () => {
  it('returns empty array for empty input', () => {
    expect(findDuplicatePairs([])).toEqual([])
  })

  it('returns empty array for single expense', () => {
    const expense: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    expect(findDuplicatePairs([expense])).toEqual([])
  })

  it('returns one pair for two identical expenses (older as expenseId)', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-01-01T11:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense1, expense2])
    expect(result).toHaveLength(1)
    const pair = result[0]
    expect(pair).toBeDefined()
    if (pair) {
      expect(pair.expenseId).toBe('exp1')
      expect(pair.duplicateExpenseId).toBe('exp2')
      expect(pair.score).toBeGreaterThanOrEqual(0.9)
    }
  })

  it('returns one pair for two identical expenses regardless of input order', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-01-01T11:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    // Reverse order
    const result = findDuplicatePairs([expense2, expense1])
    expect(result).toHaveLength(1)
    const pair = result[0]
    expect(pair).toBeDefined()
    if (pair) {
      expect(pair.expenseId).toBe('exp1')
      expect(pair.duplicateExpenseId).toBe('exp2')
    }
  })

  it('returns three pairs for three identical expenses (each combination once)', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-01-01T11:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense3: DupExpense = {
      id: 'exp3',
      createdAt: '2026-01-01T12:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense1, expense2, expense3])
    expect(result).toHaveLength(3)
    const pairs = new Set(result.map((p) => `${p.expenseId}-${p.duplicateExpenseId}`))
    expect(pairs.has('exp1-exp2')).toBe(true)
    expect(pairs.has('exp1-exp3')).toBe(true)
    expect(pairs.has('exp2-exp3')).toBe(true)
  })

  it('excludes pairs where one or both expenses do not match above threshold', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-02-01T11:00:00Z', // Far in future
      merchant: 'Different Merchant',
      amountMinor: 2000n,
      currency: 'USD',
      date: '2026-02-01',
    }
    const result = findDuplicatePairs([expense1, expense2])
    expect(result).toHaveLength(0)
  })

  it('excludes pairs with different currencies', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-01-01T11:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'EUR',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense1, expense2])
    expect(result).toHaveLength(0)
  })

  it('never pairs an expense with itself', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense1])
    expect(result).toHaveLength(0)
  })

  it('uses createdAt as canonical order (ISO string comparison)', () => {
    const expense1: DupExpense = {
      id: 'a',
      createdAt: '2026-01-01T09:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'b',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense2, expense1])
    const pair = result[0]
    expect(pair).toBeDefined()
    if (pair) {
      expect(pair.expenseId).toBe('a')
      expect(pair.duplicateExpenseId).toBe('b')
    }
  })

  it('tie-breaks by id string when createdAt is identical', () => {
    const expense1: DupExpense = {
      id: 'z_id',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'a_id',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const result = findDuplicatePairs([expense1, expense2])
    expect(result).toHaveLength(1)
    const pair = result[0]
    expect(pair).toBeDefined()
    if (pair) {
      expect(pair.expenseId).toBe('a_id')
      expect(pair.duplicateExpenseId).toBe('z_id')
    }
  })

  it('sorts output descending by score', () => {
    const expense1: DupExpense = {
      id: 'exp1',
      createdAt: '2026-01-01T10:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense2: DupExpense = {
      id: 'exp2',
      createdAt: '2026-01-01T11:00:00Z',
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-01',
    }
    const expense3: DupExpense = {
      id: 'exp3',
      createdAt: '2026-01-08T11:00:00Z', // 7 days later, lower score
      merchant: 'Test Merchant',
      amountMinor: 1000n,
      currency: 'USD',
      date: '2026-01-08',
    }
    const result = findDuplicatePairs([expense1, expense2, expense3])
    const p0 = result[0]
    const p1 = result[1]
    const p2 = result[2]
    expect(p0).toBeDefined()
    expect(p1).toBeDefined()
    expect(p2).toBeDefined()
    if (p0 && p1 && p2) {
      expect(p0.score).toBeGreaterThanOrEqual(p1.score)
      expect(p1.score).toBeGreaterThanOrEqual(p2.score)
    }
  })
})
