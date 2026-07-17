import { normalizeMerchant } from './merchants'

/**
 * Computes Sørensen–Dice coefficient over character bigrams (0..1).
 * For single-character strings: identical → 1, different → 0.
 * For empty strings: empty + empty → 1, one empty → 0.
 */
export function diceSimilarity(a: string, b: string): number {
  // Handle empty strings
  if (a.length === 0 && b.length === 0) return 1
  if (a.length === 0 || b.length === 0) return 0

  // Handle single-character strings
  if (a.length === 1 && b.length === 1) {
    return a === b ? 1 : 0
  }

  // Extract bigrams (multiset)
  const getBigrams = (s: string): Map<string, number> => {
    const bigrams = new Map<string, number>()
    // For single-char strings, treat the char as one gram
    if (s.length === 1) {
      bigrams.set(s, 1)
      return bigrams
    }
    for (let i = 0; i < s.length - 1; i++) {
      const bigram = s.substring(i, i + 2)
      bigrams.set(bigram, (bigrams.get(bigram) ?? 0) + 1)
    }
    return bigrams
  }

  const bigramsA = getBigrams(a)
  const bigramsB = getBigrams(b)

  // Compute intersection size (count min occurrences)
  let intersection = 0
  for (const [bigram, countA] of bigramsA) {
    const countB = bigramsB.get(bigram) ?? 0
    intersection += Math.min(countA, countB)
  }

  // Dice coefficient: 2*|intersection| / (|A| + |B|)
  const totalA = Array.from(bigramsA.values()).reduce((a, b) => a + b, 0)
  const totalB = Array.from(bigramsB.values()).reduce((a, b) => a + b, 0)

  return (2 * intersection) / (totalA + totalB)
}

/**
 * Compares merchant names by normalizing both via normalizeMerchant,
 * then computing diceSimilarity.
 * - Identical normalized strings → 1
 * - Both normalize to empty → 1
 * - Exactly one normalizes to empty → 0
 */
export function merchantSimilarity(a: string, b: string): number {
  const normA = normalizeMerchant(a)
  const normB = normalizeMerchant(b)

  // Both empty → 1; exactly one empty → 0
  if (normA.length === 0 && normB.length === 0) return 1
  if (normA.length === 0 || normB.length === 0) return 0

  return diceSimilarity(normA, normB)
}
