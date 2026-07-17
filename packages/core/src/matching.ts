import { merchantSimilarity } from './similarity'

/**
 * Core type for matching: merchant, amount (in minor units), currency, and ISO date.
 */
export type Matchable = {
  merchant: string
  amountMinor: bigint
  currency: string
  date: string // ISO format: YYYY-MM-DD
}

/**
 * Weights for the composite match score.
 */
export const MATCH_WEIGHTS = {
  amount: 0.5,
  merchant: 0.3,
  date: 0.2,
}

/**
 * Thresholds for classification.
 */
export const AUTO_MATCH_THRESHOLD = 0.85
export const PROPOSE_THRESHOLD = 0.55
export const DUPLICATE_THRESHOLD = 0.9

/**
 * Computes the difference in days between two ISO date strings (YYYY-MM-DD).
 * Returns absolute value of days between (always >= 0).
 */
function daysBetween(isoA: string, isoB: string): number {
  // Parse ISO date strings to UTC milliseconds
  const dateA = new Date(isoA + 'T00:00:00Z')
  const dateB = new Date(isoB + 'T00:00:00Z')
  const diffMs = Math.abs(dateA.getTime() - dateB.getTime())
  // Convert to days
  return Math.round(diffMs / (1000 * 60 * 60 * 24))
}

/**
 * Computes date score based on days between.
 * 0 days -> 1, <=3 -> 0.8, <=7 -> 0.5, <=14 -> 0.2, else 0.
 */
function dateScore(days: number): number {
  if (days === 0) return 1
  if (days <= 3) return 0.8
  if (days <= 7) return 0.5
  if (days <= 14) return 0.2
  return 0
}

/**
 * Computes amount score for two bigint amounts (in minor units).
 * Same currency required; different currencies -> amount component is 0.
 * Score = 1 - min(1, |a-b| / max(a,b)); exact match -> 1; zero amount edge -> 1.
 */
function amountScore(aMinor: bigint, bMinor: bigint): number {
  const diff = aMinor > bMinor ? aMinor - bMinor : bMinor - aMinor
  const denom = aMinor > bMinor ? aMinor : bMinor

  // Zero amount edge case: both are 0 -> score = 1
  if (denom === 0n) return 1

  // Safe: diff/denom is always in [0, 1] range
  const ratio = Number(diff) / Number(denom)
  return 1 - Math.min(1, ratio)
}

/**
 * Computes composite match score (0..1) for two Matchable transactions.
 * Same currency required (different currency -> whole score is 0).
 * Weights: amount 0.5, merchant 0.3, date 0.2.
 */
export function matchScore(a: Matchable, b: Matchable): number {
  // Different currencies -> cannot be the same purchase (case-insensitive on the
  // ISO code, matching the Edge Function lockstep copy).
  if (a.currency.toUpperCase() !== b.currency.toUpperCase()) {
    return 0
  }

  const amtScore = amountScore(a.amountMinor, b.amountMinor)
  const mchScore = merchantSimilarity(a.merchant, b.merchant)
  const days = daysBetween(a.date, b.date)
  const dScore = dateScore(days)

  return (
    MATCH_WEIGHTS.amount * amtScore +
    MATCH_WEIGHTS.merchant * mchScore +
    MATCH_WEIGHTS.date * dScore
  )
}

/**
 * Classifies a score into 'auto' (>= 0.85), 'propose' (>= 0.55), or 'none'.
 */
export function classifyMatch(score: number): 'auto' | 'propose' | 'none' {
  if (score >= AUTO_MATCH_THRESHOLD) return 'auto'
  if (score >= PROPOSE_THRESHOLD) return 'propose'
  return 'none'
}

/**
 * Scores all candidates against target and returns sorted by score descending,
 * with classifications. Filters out 'none' classification.
 */
export function bestMatches(
  target: Matchable,
  candidates: Array<{ id: string } & Matchable>
): Array<{ id: string; score: number; classification: 'auto' | 'propose' | 'none' }> {
  const scored = candidates.map((c) => {
    const score = matchScore(target, c)
    return {
      id: c.id,
      score,
      classification: classifyMatch(score),
    }
  })

  // Filter out 'none' and sort by score descending
  return scored.filter((s) => s.classification !== 'none').sort((a, b) => b.score - a.score)
}

/**
 * Flags duplicate candidates with score >= DUPLICATE_THRESHOLD.
 * Excludes the target by id (never auto-delete).
 */
export function duplicateCandidates(
  target: { id: string } & Matchable,
  others: Array<{ id: string } & Matchable>
): Array<{ id: string; score: number }> {
  return others
    .filter((o) => o.id !== target.id) // exclude target itself
    .map((o) => ({ id: o.id, score: matchScore(target, o) }))
    .filter((s) => s.score >= DUPLICATE_THRESHOLD)
    .sort((a, b) => b.score - a.score) // strongest duplicate first (consistent with bestMatches)
}
