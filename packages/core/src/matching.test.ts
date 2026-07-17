import { describe, it, expect } from 'vitest'
import {
  Matchable,
  matchScore,
  classifyMatch,
  bestMatches,
  duplicateCandidates,
  MATCH_WEIGHTS,
  AUTO_MATCH_THRESHOLD,
  PROPOSE_THRESHOLD,
  DUPLICATE_THRESHOLD,
} from './matching'

describe('matching scorer', () => {
  describe('matchScore', () => {
    it('scores identical purchases as >= 0.85 (auto)', () => {
      const a: Matchable = {
        merchant: 'STARBUCKS #4',
        amountMinor: 2500n, // $25.00
        currency: 'USD',
        date: '2026-07-15',
      }
      const b: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const score = matchScore(a, b)
      expect(score).toBeGreaterThanOrEqual(AUTO_MATCH_THRESHOLD)
    })

    it('scores tip variance (20 vs 26, +1 day) as propose not auto', () => {
      const receipt: Matchable = {
        merchant: 'STARBUCKS #4',
        amountMinor: 2000n, // $20.00
        currency: 'USD',
        date: '2026-07-15',
      }
      const card: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2600n, // $26.00 (30% variance - large tip)
        currency: 'USD',
        date: '2026-07-16',
      }
      const score = matchScore(receipt, card)
      expect(score).toBeLessThan(AUTO_MATCH_THRESHOLD)
      expect(score).toBeGreaterThanOrEqual(PROPOSE_THRESHOLD)
    })

    it('returns 0 for different currencies (even if amounts match)', () => {
      const a: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const b: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'EUR',
        date: '2026-07-15',
      }
      const score = matchScore(a, b)
      expect(score).toBe(0)
    })

    it('drops below propose threshold with far date and different merchant', () => {
      const a: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const b: Matchable = {
        merchant: 'Coffee Shop', // different merchant
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-08-14', // 30 days later (date score = 0)
      }
      const score = matchScore(a, b)
      // amount=1, merchant=low (different), date=0 -> should drop below 0.55
      expect(score).toBeLessThan(PROPOSE_THRESHOLD)
    })

    it('applies correct weights (amount 0.5, merchant 0.3, date 0.2)', () => {
      expect(MATCH_WEIGHTS.amount).toBe(0.5)
      expect(MATCH_WEIGHTS.merchant).toBe(0.3)
      expect(MATCH_WEIGHTS.date).toBe(0.2)
    })

    it('handles exact amount match (0 diff)', () => {
      const a: Matchable = {
        merchant: 'Store',
        amountMinor: 1000n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const b: Matchable = {
        merchant: 'Store',
        amountMinor: 1000n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const score = matchScore(a, b)
      // all perfect: amount=1, merchant=1, date=1 -> 0.5*1 + 0.3*1 + 0.2*1 = 1
      expect(score).toBe(1)
    })

    it('handles zero-amount edge case', () => {
      const a: Matchable = {
        merchant: 'Store',
        amountMinor: 0n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const b: Matchable = {
        merchant: 'Store',
        amountMinor: 0n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const score = matchScore(a, b)
      // 0 denom -> amountScore = 1 -> score = 1
      expect(score).toBe(1)
    })

    it('applies date score: 0 days -> 1, <=3 -> 0.8, <=7 -> 0.5, <=14 -> 0.2, else 0', () => {
      const base: Matchable = {
        merchant: 'Store',
        amountMinor: 1000n,
        currency: 'USD',
        date: '2026-07-15',
      }

      // 0 days
      let other = { ...base, date: '2026-07-15' }
      let score = matchScore(base, other)
      expect(score).toBe(1) // all components = 1

      // 1 day
      other = { ...base, date: '2026-07-16' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.8 -> 0.5+0.3+0.16 = 0.96
      expect(score).toBeCloseTo(0.96, 2)

      // 3 days
      other = { ...base, date: '2026-07-18' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.8
      expect(score).toBeCloseTo(0.96, 2)

      // 4 days
      other = { ...base, date: '2026-07-19' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.5 -> 0.5+0.3+0.1 = 0.9
      expect(score).toBeCloseTo(0.9, 2)

      // 7 days
      other = { ...base, date: '2026-07-22' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.5
      expect(score).toBeCloseTo(0.9, 2)

      // 8 days
      other = { ...base, date: '2026-07-23' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.2 -> 0.5+0.3+0.04 = 0.84
      expect(score).toBeCloseTo(0.84, 2)

      // 14 days
      other = { ...base, date: '2026-07-29' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0.2
      expect(score).toBeCloseTo(0.84, 2)

      // 15 days
      other = { ...base, date: '2026-07-30' }
      score = matchScore(base, other)
      // amount=1, merchant=1, date=0 -> 0.5+0.3+0 = 0.8
      expect(score).toBeCloseTo(0.8, 2)
    })
  })

  describe('classifyMatch', () => {
    it('classifies >= AUTO_MATCH_THRESHOLD as auto', () => {
      expect(classifyMatch(AUTO_MATCH_THRESHOLD)).toBe('auto')
      expect(classifyMatch(0.95)).toBe('auto')
    })

    it('classifies >= PROPOSE_THRESHOLD and < AUTO_MATCH_THRESHOLD as propose', () => {
      expect(classifyMatch(PROPOSE_THRESHOLD)).toBe('propose')
      expect(classifyMatch(0.7)).toBe('propose')
      expect(classifyMatch(AUTO_MATCH_THRESHOLD - 0.001)).toBe('propose')
    })

    it('classifies < PROPOSE_THRESHOLD as none', () => {
      expect(classifyMatch(PROPOSE_THRESHOLD - 0.001)).toBe('none')
      expect(classifyMatch(0)).toBe('none')
    })
  })

  describe('bestMatches', () => {
    it('returns scored candidates sorted descending', () => {
      const target: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const candidates = [
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
        {
          id: 'c2',
          merchant: 'Starbucks',
          amountMinor: 2600n,
          currency: 'USD',
          date: '2026-07-20',
        },
        {
          id: 'c3',
          merchant: 'SQ *Starbucks', // similar merchant to still be above threshold
          amountMinor: 2550n, // slightly different amount
          currency: 'USD',
          date: '2026-07-15',
        },
      ]
      const results = bestMatches(target, candidates)
      // c1 should have highest score (perfect match)
      // c2 should have lower score (slightly different amount/date)
      // c3 should have good score (similar merchant, same amount/date)
      expect(results).toHaveLength(3)
      expect(results[0]!.id).toBe('c1')
      expect(results[0]!.score).toBe(1)
      expect(results[1]!.id).toBe('c3')
      expect(results[1]!.score).toBeLessThan(results[0]!.score)
      expect(results[1]!.score).toBeGreaterThan(results[2]!.score)
      expect(results[2]!.id).toBe('c2')
    })

    it('filters out none classification', () => {
      const target: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const candidates = [
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
        {
          id: 'c2',
          merchant: 'Delta',
          amountMinor: 5000n,
          currency: 'USD',
          date: '2026-10-15', // 90 days later -> score will be 0 -> none
        },
      ]
      const results = bestMatches(target, candidates)
      // should only include c1
      expect(results).toHaveLength(1)
      expect(results[0]!.id).toBe('c1')
    })

    it('includes scores and classifications in output', () => {
      const target: Matchable = {
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const candidates = [
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
      ]
      const results = bestMatches(target, candidates)
      expect(results).toHaveLength(1)
      expect(results[0]!).toHaveProperty('id')
      expect(results[0]!).toHaveProperty('score')
      expect(results[0]!).toHaveProperty('classification')
      expect(results[0]!.score).toBe(1)
      expect(results[0]!.classification).toBe('auto')
    })
  })

  describe('duplicateCandidates', () => {
    it('keeps only score >= DUPLICATE_THRESHOLD', () => {
      const target = {
        id: 'target',
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const others = [
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15', // score = 1 >= 0.9
        },
        {
          id: 'c2',
          merchant: 'Starbucks',
          amountMinor: 2600n,
          currency: 'USD',
          date: '2026-07-20', // score will be < 0.9
        },
      ]
      const results = duplicateCandidates(target, others)
      expect(results).toHaveLength(1)
      expect(results[0]!.id).toBe('c1')
      expect(results[0]!.score).toBe(1)
    })

    it('excludes the target by id (never auto-delete)', () => {
      const target = {
        id: 'target',
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const others = [
        {
          id: 'target', // same id as target
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
      ]
      const results = duplicateCandidates(target, others)
      // should only include c1, not target
      expect(results).toHaveLength(1)
      expect(results[0]!.id).toBe('c1')
    })

    it('flags duplicates without deleting (3C surfaces)', () => {
      const target = {
        id: 'target',
        merchant: 'Starbucks',
        amountMinor: 2500n,
        currency: 'USD',
        date: '2026-07-15',
      }
      const others = [
        {
          id: 'c1',
          merchant: 'Starbucks',
          amountMinor: 2500n,
          currency: 'USD',
          date: '2026-07-15',
        },
      ]
      const results = duplicateCandidates(target, others)
      // should return candidates with id and score, not delete
      expect(results).toHaveLength(1)
      expect(results[0]!).toEqual({ id: 'c1', score: 1 })
    })
  })
})
