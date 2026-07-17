import { describe, it, expect } from 'vitest'
import { expenseInsertSchema, categoryInsertSchema, budgetInsertSchema } from './validation'

const validExpense = {
  merchant: 'Blue Bottle',
  amount_minor: 1234n,
  currency: 'USD',
  spent_on: '2026-07-14',
  origin: 'manual' as const,
}

describe('expenseInsertSchema', () => {
  it('accepts a minimal manual expense', () => {
    const r = expenseInsertSchema.parse(validExpense)
    expect(r.billable).toBe(false)
    expect(r.tags).toEqual([])
  })
  it('rejects float amounts and non-ISO currency', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, amount_minor: 12.34 })).toThrow()
    expect(() => expenseInsertSchema.parse({ ...validExpense, currency: 'usd$' })).toThrow()
  })
  it('rejects invalid dates', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, spent_on: '14/07/2026' })).toThrow()
  })
  it('rejects impossible calendar dates', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, spent_on: '2026-99-99' })).toThrow()
    expect(() => expenseInsertSchema.parse({ ...validExpense, spent_on: '2026-02-30' })).toThrow()
  })
  it('rejects unknown origin', () => {
    expect(() => expenseInsertSchema.parse({ ...validExpense, origin: 'approved' })).toThrow()
  })
})

describe('categoryInsertSchema', () => {
  it('requires a non-empty trimmed name', () => {
    expect(categoryInsertSchema.parse({ name: ' Meals ' }).name).toBe('Meals')
    expect(() => categoryInsertSchema.parse({ name: '   ' })).toThrow()
  })
})

describe('budgetInsertSchema', () => {
  it('requires positive amount and monthly period', () => {
    const r = budgetInsertSchema.parse({ amount_minor: 50000n, currency: 'USD' })
    expect(r.period).toBe('monthly')
    expect(r.alert_threshold_pct).toBe(80)
    expect(() => budgetInsertSchema.parse({ amount_minor: 0n, currency: 'USD' })).toThrow()
  })
})
