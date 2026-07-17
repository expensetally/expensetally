import { describe, it, expect } from 'vitest'
import { diceSimilarity, merchantSimilarity } from './similarity'

describe('diceSimilarity', () => {
  it('returns 1 for identical strings', () => {
    expect(diceSimilarity('test', 'test')).toBe(1)
  })

  it('returns 0 for completely disjoint strings', () => {
    expect(diceSimilarity('abc', 'xyz')).toBe(0)
  })

  it('computes Sørensen–Dice coefficient over bigrams', () => {
    // 'night' bigrams: ni,ig,gh,ht
    // 'nacht' bigrams: na,ac,ch,ht
    // intersection: ht (1 common)
    // union: 4 + 4 = 8, intersection 1
    // Dice = 2*1 / (4+4) = 2/8 = 0.25
    expect(diceSimilarity('night', 'nacht')).toBeCloseTo(0.25, 2)
  })

  it('handles single-character strings without NaN', () => {
    expect(diceSimilarity('a', 'a')).toBe(1)
    expect(diceSimilarity('a', 'b')).toBe(0)
  })

  it('handles empty strings', () => {
    expect(diceSimilarity('', '')).toBe(1)
    expect(diceSimilarity('', 'test')).toBe(0)
    expect(diceSimilarity('test', '')).toBe(0)
  })
})

describe('merchantSimilarity', () => {
  it('returns 1 for identical merchants after normalization', () => {
    expect(merchantSimilarity('STARBUCKS #123', 'Starbucks')).toBe(1)
  })

  it('returns high score for similar normalized merchants', () => {
    const score = merchantSimilarity('SQ *BLUE BOTTLE', 'Blue Bottle Coffee')
    expect(score).toBeGreaterThan(0.6)
  })

  it('returns low score for dissimilar merchants', () => {
    const score = merchantSimilarity('Delta', 'Starbucks')
    expect(score).toBeLessThan(0.3)
  })

  it('returns 1 when both normalize to empty', () => {
    expect(merchantSimilarity('   ', '  ')).toBe(1)
  })

  it('returns 0 when exactly one normalizes to empty', () => {
    expect(merchantSimilarity('   ', 'Starbucks')).toBe(0)
    expect(merchantSimilarity('Starbucks', '   ')).toBe(0)
  })

  it('normalizes before comparing', () => {
    expect(merchantSimilarity("McDonald's F1234", 'mcdonalds')).toBe(1)
  })
})
