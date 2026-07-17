import { describe, it, expect } from 'vitest'
import {
  spendByCategory,
  spendOverTime,
  topMerchants,
  periodTotals,
  toCsv,
  type DashExpense,
} from './dashboard'

describe('spendByCategory', () => {
  it('groups expenses by category and calculates percentages (home currency only)', () => {
    const expenses: DashExpense[] = [
      { merchant: 'Store A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'Store B', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat1' },
      { merchant: 'Restaurant', amount_minor: 3000n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat2' },
    ]
    const result = spendByCategory(expenses, 'USD')
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ category_id: 'cat2', totalMinor: 3000n, pct: 50 })
    expect(result[1]).toEqual({ category_id: 'cat1', totalMinor: 3000n, pct: 50 })
  })

  it('excludes foreign-currency expenses from totals', () => {
    const expenses: DashExpense[] = [
      { merchant: 'Store A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'Store B', amount_minor: 5000n, currency: 'EUR', spent_on: '2026-07-02', category_id: 'cat1' },
    ]
    const result = spendByCategory(expenses, 'USD')
    expect(result).toHaveLength(1)
    expect(result[0]).toEqual({ category_id: 'cat1', totalMinor: 1000n, pct: 100 })
  })

  it('floors percentages via bigint division', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 333n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 333n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat2' },
      { merchant: 'C', amount_minor: 333n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat3' },
    ]
    const result = spendByCategory(expenses, 'USD')
    // 999 total: each 333 / 999 * 100 = 33.33... → 33
    expect(result).toHaveLength(3)
    expect(result.every((r) => r.pct === 33)).toBe(true)
  })

  it('handles null category_id', () => {
    const expenses: DashExpense[] = [
      { merchant: 'Store A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: null },
      { merchant: 'Store B', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-02', category_id: null },
    ]
    const result = spendByCategory(expenses, 'USD')
    expect(result).toHaveLength(1)
    expect(result[0]).toEqual({ category_id: null, totalMinor: 3000n, pct: 100 })
  })

  it('sorts by total descending', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 100n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 300n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat2' },
      { merchant: 'C', amount_minor: 200n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat3' },
    ]
    const result = spendByCategory(expenses, 'USD')
    expect(result.map((r) => r.totalMinor)).toEqual([300n, 200n, 100n])
  })
})

describe('spendOverTime', () => {
  it('buckets by day with zero-fill across the range', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat1' },
    ]
    const result = spendOverTime(
      expenses,
      'USD',
      'day',
      { from: '2026-07-01', to: '2026-07-04' }
    )
    expect(result).toHaveLength(3)
    expect(result[0]).toEqual({ bucket: '2026-07-01', totalMinor: 1000n })
    expect(result[1]).toEqual({ bucket: '2026-07-02', totalMinor: 0n })
    expect(result[2]).toEqual({ bucket: '2026-07-03', totalMinor: 2000n })
  })

  it('buckets by month with zero-fill across the range', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-15', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-25', category_id: 'cat1' },
      { merchant: 'C', amount_minor: 500n, currency: 'USD', spent_on: '2026-09-10', category_id: 'cat1' },
    ]
    const result = spendOverTime(
      expenses,
      'USD',
      'month',
      { from: '2026-07-01', to: '2026-10-01' }
    )
    expect(result).toHaveLength(3)
    expect(result[0]!).toEqual({ bucket: '2026-07', totalMinor: 3000n })
    expect(result[1]!).toEqual({ bucket: '2026-08', totalMinor: 0n })
    expect(result[2]!).toEqual({ bucket: '2026-09', totalMinor: 500n })
  })

  it('excludes foreign-currency expenses', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 5000n, currency: 'EUR', spent_on: '2026-07-02', category_id: 'cat1' },
    ]
    const result = spendOverTime(
      expenses,
      'USD',
      'day',
      { from: '2026-07-01', to: '2026-07-03' }
    )
    expect(result[0]!).toEqual({ bucket: '2026-07-01', totalMinor: 1000n })
    expect(result[1]!).toEqual({ bucket: '2026-07-02', totalMinor: 0n })
  })
})

describe('topMerchants', () => {
  it('normalizes merchant names and groups by normalized name', () => {
    const expenses: DashExpense[] = [
      { merchant: 'Sq *Store A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'sq * store a', amount_minor: 500n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat1' },
      { merchant: 'Store B #123', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat1' },
    ]
    const result = topMerchants(expenses, 'USD', 5)
    expect(result).toHaveLength(2)
    expect(result[0]).toEqual({ merchant: 'store b', count: 1, totalMinor: 2000n })
    expect(result[1]).toEqual({ merchant: 'store a', count: 2, totalMinor: 1500n })
  })

  it('respects the limit parameter', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 100n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 200n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat1' },
      { merchant: 'C', amount_minor: 300n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat1' },
      { merchant: 'D', amount_minor: 400n, currency: 'USD', spent_on: '2026-07-04', category_id: 'cat1' },
    ]
    const result = topMerchants(expenses, 'USD', 2)
    expect(result).toHaveLength(2)
    expect(result[0]!.merchant).toBe('d')
    expect(result[1]!.merchant).toBe('c')
  })

  it('sorts by total descending', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 100n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 300n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat1' },
      { merchant: 'C', amount_minor: 200n, currency: 'USD', spent_on: '2026-07-03', category_id: 'cat1' },
    ]
    const result = topMerchants(expenses, 'USD')
    expect(result.map((r) => r.totalMinor)).toEqual([300n, 200n, 100n])
  })

  it('excludes foreign-currency expenses', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 5000n, currency: 'EUR', spent_on: '2026-07-02', category_id: 'cat1' },
    ]
    const result = topMerchants(expenses, 'USD')
    expect(result).toHaveLength(1)
    expect(result[0]!.merchant).toBe('a')
  })

  it('defaults limit to 5', () => {
    const expenses: DashExpense[] = Array.from({ length: 10 }, (_, i) => ({
      merchant: `Merchant ${i}`,
      amount_minor: BigInt((10 - i) * 100),
      currency: 'USD',
      spent_on: '2026-07-01',
      category_id: 'cat1',
    }))
    const result = topMerchants(expenses, 'USD')
    expect(result).toHaveLength(5)
  })
})

describe('periodTotals', () => {
  it('sums home-currency expenses only', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-02', category_id: 'cat1' },
    ]
    const result = periodTotals(expenses, 'USD')
    expect(result).toEqual({ homeTotalMinor: 3000n, otherCurrencyCount: 0 })
  })

  it('counts foreign-currency expenses in otherCurrencyCount', () => {
    const expenses: DashExpense[] = [
      { merchant: 'A', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01', category_id: 'cat1' },
      { merchant: 'B', amount_minor: 2000n, currency: 'EUR', spent_on: '2026-07-02', category_id: 'cat1' },
      { merchant: 'C', amount_minor: 1500n, currency: 'GBP', spent_on: '2026-07-03', category_id: 'cat1' },
      { merchant: 'D', amount_minor: 500n, currency: 'USD', spent_on: '2026-07-04', category_id: 'cat1' },
    ]
    const result = periodTotals(expenses, 'USD')
    expect(result).toEqual({ homeTotalMinor: 1500n, otherCurrencyCount: 2 })
  })

  it('returns 0 for empty expenses', () => {
    const result = periodTotals([], 'USD')
    expect(result).toEqual({ homeTotalMinor: 0n, otherCurrencyCount: 0 })
  })
})

describe('toCsv', () => {
  it('formats a simple CSV with headers', () => {
    const data = [
      { name: 'Alice', age: 30 },
      { name: 'Bob', age: 25 },
    ]
    const columns = [
      { key: 'name', label: 'Name' },
      { key: 'age', label: 'Age' },
    ]
    const csv = toCsv(data, columns)
    expect(csv).toBe('Name,Age\nAlice,30\nBob,25\n')
  })

  it('escapes fields containing commas', () => {
    const data = [{ name: 'Smith, John', category: 'Food' }]
    const columns = [
      { key: 'name', label: 'Name' },
      { key: 'category', label: 'Category' },
    ]
    const csv = toCsv(data, columns)
    expect(csv).toBe('Name,Category\n"Smith, John",Food\n')
  })

  it('escapes fields containing quotes', () => {
    const data = [{ name: 'John "Jack" Smith', category: 'Food' }]
    const columns = [
      { key: 'name', label: 'Name' },
      { key: 'category', label: 'Category' },
    ]
    const csv = toCsv(data, columns)
    expect(csv).toBe('Name,Category\n"John ""Jack"" Smith",Food\n')
  })

  it('escapes fields containing newlines', () => {
    const data = [{ description: 'Line 1\nLine 2', amount: '100' }]
    const columns = [
      { key: 'description', label: 'Description' },
      { key: 'amount', label: 'Amount' },
    ]
    const csv = toCsv(data, columns)
    expect(csv).toBe('Description,Amount\n"Line 1\nLine 2",100\n')
  })

  it('combines multiple escaping needs', () => {
    const data = [{ notes: 'Cost is "50,000" per\nunit', id: '1' }]
    const columns = [
      { key: 'id', label: 'ID' },
      { key: 'notes', label: 'Notes' },
    ]
    const csv = toCsv(data, columns)
    expect(csv).toBe('ID,Notes\n1,"Cost is ""50,000"" per\nunit"\n')
  })

  it('handles empty data array', () => {
    const columns = [
      { key: 'name', label: 'Name' },
      { key: 'value', label: 'Value' },
    ]
    const csv = toCsv([], columns)
    expect(csv).toBe('Name,Value\n')
  })

  it('handles missing keys gracefully', () => {
    const data = [{ name: 'Alice' }, { name: 'Bob', extra: 'field' }]
    const columns = [{ key: 'name', label: 'Name' }]
    const csv = toCsv(data, columns)
    expect(csv).toBe('Name\nAlice\nBob\n')
  })
})
