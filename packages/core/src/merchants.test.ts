import { describe, it, expect } from 'vitest'
import { normalizeMerchant, findMerchantRule } from './merchants'

describe('normalizeMerchant', () => {
  it('lowercases, trims, collapses whitespace', () => {
    expect(normalizeMerchant('  Blue   Bottle  ')).toBe('blue bottle')
  })
  it('strips store numbers, punctuation, and payment-processor noise', () => {
    expect(normalizeMerchant('STARBUCKS #4321')).toBe('starbucks')
    expect(normalizeMerchant("McDonald's F1234")).toBe('mcdonalds')
    expect(normalizeMerchant('SQ *BLUE BOTTLE COFFEE')).toBe('blue bottle coffee')
    expect(normalizeMerchant('TST* JOES DINER 042')).toBe('joes diner')
  })
  it('keeps meaningful digits inside names', () => {
    expect(normalizeMerchant('7-Eleven')).toBe('7-eleven')
  })
  it('returns empty string for empty/whitespace input', () => {
    expect(normalizeMerchant('   ')).toBe('')
  })
})

describe('findMerchantRule', () => {
  const rules = [
    { merchant_normalized: 'starbucks', category_id: 'cat-meals' },
    { merchant_normalized: 'blue bottle coffee', category_id: 'cat-coffee' },
  ]
  it('matches on normalized equality', () => {
    expect(findMerchantRule(rules, 'STARBUCKS #4321')).toBe('cat-meals')
  })
  it('returns null when no rule matches', () => {
    expect(findMerchantRule(rules, 'Delta Airlines')).toBeNull()
  })
  it('returns null for empty merchant', () => {
    expect(findMerchantRule(rules, '')).toBeNull()
  })
})
