import { describe, it, expect } from 'vitest'
import {
  spentForBudget,
  budgetProgress,
  monthRange,
  filterToMonth,
  type BudgetLike,
  type ExpenseLike,
} from './budgets'

describe('spentForBudget', () => {
  it('sums same-currency expenses for an overall budget (category_id null)', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01' },
      { category_id: 'cat2', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-02' },
      { category_id: 'cat1', amount_minor: 500n, currency: 'USD', spent_on: '2026-07-03' },
    ]
    expect(spentForBudget(budget, expenses)).toBe(3500n)
  })

  it('sums only expenses matching a per-category budget', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: 'cat1',
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01' },
      { category_id: 'cat2', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-02' },
      { category_id: 'cat1', amount_minor: 500n, currency: 'USD', spent_on: '2026-07-03' },
    ]
    expect(spentForBudget(budget, expenses)).toBe(1500n)
  })

  it('excludes foreign-currency expenses from the total', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01' },
      { category_id: 'cat2', amount_minor: 2000n, currency: 'EUR', spent_on: '2026-07-02' },
      { category_id: 'cat1', amount_minor: 500n, currency: 'USD', spent_on: '2026-07-03' },
    ]
    expect(spentForBudget(budget, expenses)).toBe(1500n)
  })

  it('returns 0n when no matching expenses exist', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: 'cat99',
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    expect(spentForBudget(budget, expenses)).toBe(0n)
  })
})

describe('budgetProgress', () => {
  it('calculates progress with pct (floor of spent*100/limit)', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 80000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.spentMinor).toBe(80000n)
    expect(result.limitMinor).toBe(100000n)
    expect(result.pct).toBe(80)
    expect(result.remainingMinor).toBe(20000n)
  })

  it('floors pct via bigint division (spent*100/limit)', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 30000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 25999n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    // 25999 * 100 / 30000 = 2599900 / 30000 = 86.663, floors to 86
    expect(result.pct).toBe(86)
  })

  it('returns state under when pct < threshold', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 79000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.pct).toBe(79)
    expect(result.state).toBe('under')
  })

  it('returns state approaching when threshold <= pct < 100', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 80000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.pct).toBe(80)
    expect(result.state).toBe('approaching')
  })

  it('returns state over when pct >= 100', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 100000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.pct).toBe(100)
    expect(result.state).toBe('over')
  })

  it('returns negative remaining when spent > limit', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 100000n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 120000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.pct).toBe(120)
    expect(result.remainingMinor).toBe(-20000n)
    expect(result.state).toBe('over')
  })

  it('returns pct 0 when limit is 0', () => {
    const budget: BudgetLike = {
      id: 'b1',
      category_id: null,
      amount_minor: 0n,
      currency: 'USD',
      alert_threshold_pct: 80,
    }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 100n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = budgetProgress(budget, expenses)
    expect(result.pct).toBe(0)
  })
})

describe('monthRange', () => {
  it('returns ISO date bounds for a month (from inclusive, to exclusive)', () => {
    const result = monthRange(2026, 7)
    expect(result.from).toBe('2026-07-01')
    expect(result.to).toBe('2026-08-01')
  })

  it('handles January (month 1)', () => {
    const result = monthRange(2026, 1)
    expect(result.from).toBe('2026-01-01')
    expect(result.to).toBe('2026-02-01')
  })

  it('handles February in non-leap year', () => {
    const result = monthRange(2026, 2)
    expect(result.from).toBe('2026-02-01')
    expect(result.to).toBe('2026-03-01')
  })

  it('handles February in leap year', () => {
    const result = monthRange(2024, 2)
    expect(result.from).toBe('2024-02-01')
    expect(result.to).toBe('2024-03-01')
  })

  it('handles December → January year rollover', () => {
    const result = monthRange(2026, 12)
    expect(result.from).toBe('2026-12-01')
    expect(result.to).toBe('2027-01-01')
  })
})

describe('filterToMonth', () => {
  it('includes expenses on the start date and within the range', () => {
    const range = { from: '2026-07-01', to: '2026-08-01' }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-01' },
      { category_id: 'cat1', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-15' },
      { category_id: 'cat1', amount_minor: 3000n, currency: 'USD', spent_on: '2026-07-31' },
    ]
    const result = filterToMonth(expenses, range)
    expect(result).toHaveLength(3)
  })

  it('excludes expenses on and after the end date', () => {
    const range = { from: '2026-07-01', to: '2026-08-01' }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-07-31' },
      { category_id: 'cat1', amount_minor: 2000n, currency: 'USD', spent_on: '2026-08-01' },
      { category_id: 'cat1', amount_minor: 3000n, currency: 'USD', spent_on: '2026-08-15' },
    ]
    const result = filterToMonth(expenses, range)
    expect(result).toHaveLength(1)
    if (result.length === 1) {
      expect(result[0]!.spent_on).toBe('2026-07-31')
    }
  })

  it('excludes expenses before the start date', () => {
    const range = { from: '2026-07-01', to: '2026-08-01' }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-06-30' },
      { category_id: 'cat1', amount_minor: 2000n, currency: 'USD', spent_on: '2026-07-01' },
    ]
    const result = filterToMonth(expenses, range)
    expect(result).toHaveLength(1)
    if (result.length === 1) {
      expect(result[0]!.spent_on).toBe('2026-07-01')
    }
  })

  it('returns empty array when no expenses match', () => {
    const range = { from: '2026-07-01', to: '2026-08-01' }
    const expenses: ExpenseLike[] = [
      { category_id: 'cat1', amount_minor: 1000n, currency: 'USD', spent_on: '2026-06-15' },
      { category_id: 'cat1', amount_minor: 2000n, currency: 'USD', spent_on: '2026-08-15' },
    ]
    const result = filterToMonth(expenses, range)
    expect(result).toHaveLength(0)
  })
})
