import { duplicateCandidates, DUPLICATE_THRESHOLD, type Matchable } from './matching'

/**
 * An expense with the fields required for duplicate detection:
 * id and createdAt for canonical ordering, plus Matchable fields.
 */
export type DupExpense = {
  id: string
  createdAt: string // ISO 8601 timestamp for canonical ordering
} & Matchable

/**
 * Canonical ordering: for an unordered pair, the expenseId is the OLDER by createdAt
 * (ISO string comparison), tie-broken by smaller id string. The duplicateExpenseId is
 * the newer/other expense.
 */
function canonicalOrder(
  exp1: DupExpense,
  exp2: DupExpense
): [expenseId: string, duplicateExpenseId: string] {
  // Compare by createdAt (ISO string comparison)
  if (exp1.createdAt < exp2.createdAt) {
    return [exp1.id, exp2.id]
  }
  if (exp1.createdAt > exp2.createdAt) {
    return [exp2.id, exp1.id]
  }
  // Tie-break by id string
  if (exp1.id < exp2.id) {
    return [exp1.id, exp2.id]
  }
  return [exp2.id, exp1.id]
}

/**
 * Finds all duplicate pairs in an expense list.
 * Each unordered pair scoring >= DUPLICATE_THRESHOLD appears exactly once in
 * canonical order (older by createdAt as expenseId). Results sorted desc by score.
 *
 * @param expenses - Array of expenses with id, createdAt, and Matchable fields
 * @returns Array of duplicate pairs sorted desc by score
 */
export function findDuplicatePairs(
  expenses: DupExpense[]
): Array<{ expenseId: string; duplicateExpenseId: string; score: number }> {
  const pairs: Array<{ expenseId: string; duplicateExpenseId: string; score: number }> = []
  const seen = new Set<string>()

  // For each expense, find its duplicate candidates
  for (let i = 0; i < expenses.length; i++) {
    const target = expenses[i]!
    const others: Array<{ id: string } & Matchable> = []
    for (let j = i + 1; j < expenses.length; j++) {
      others.push(expenses[j]!)
    }

    // Use duplicateCandidates to get scored duplicates (score >= DUPLICATE_THRESHOLD)
    const candidates = duplicateCandidates(target, others)

    for (const candidate of candidates) {
      // Find the candidate expense by id from the original array
      let found: DupExpense | null = null
      for (let j = 0; j < expenses.length; j++) {
        const e = expenses[j]
        if (e && e.id === candidate.id) {
          found = e
          break
        }
      }
      if (found !== null) {
        // Compute canonical ordering
        const [expenseId, duplicateExpenseId] = canonicalOrder(target, found)

        // Create a unique key to avoid duplicates
        const pairKey = `${expenseId}|${duplicateExpenseId}`
        if (!seen.has(pairKey)) {
          seen.add(pairKey)
          pairs.push({
            expenseId,
            duplicateExpenseId,
            score: candidate.score,
          })
        }
      }
    }
  }

  // Sort by score descending
  pairs.sort((a, b) => b.score - a.score)

  return pairs
}
