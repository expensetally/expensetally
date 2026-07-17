// Lockstep copy of the tested matching + duplicates engine:
// packages/core/src/{merchants,similarity,matching,duplicates}.ts. The Deno
// runtime cannot import the pnpm workspace package. Keep in lockstep (decisions #19).

const PROCESSOR_PREFIX = /^(sq|tst|py|pp|sp|gpay)\s*\*\s*/i
const STORE_SUFFIX = /\s+(#\d+|f\d+|\d{2,})\s*$/i

function normalizeMerchant(raw: string): string {
  let s = raw.trim().toLowerCase()
  s = s.replace(PROCESSOR_PREFIX, '')
  s = s.replace(STORE_SUFFIX, '')
  s = s.replace(/['’.]/g, '')
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

function bigrams(s: string): Map<string, number> {
  const m = new Map<string, number>()
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2)
    m.set(g, (m.get(g) ?? 0) + 1)
  }
  return m
}

function diceSimilarity(a: string, b: string): number {
  if (a.length === 1 && b.length === 1) return a === b ? 1 : 0
  const A = a.length < 2 ? new Map([[a, 1]]) : bigrams(a)
  const B = b.length < 2 ? new Map([[b, 1]]) : bigrams(b)
  let inter = 0
  let sizeA = 0
  let sizeB = 0
  for (const v of A.values()) sizeA += v
  for (const v of B.values()) sizeB += v
  for (const [g, ca] of A) {
    const cb = B.get(g)
    if (cb) inter += Math.min(ca, cb)
  }
  return sizeA + sizeB === 0 ? 1 : (2 * inter) / (sizeA + sizeB)
}

function merchantSimilarity(a: string, b: string): number {
  const na = normalizeMerchant(a)
  const nb = normalizeMerchant(b)
  if (na === '' && nb === '') return 1
  if (na === '' || nb === '') return 0
  return diceSimilarity(na, nb)
}

export type Matchable = { merchant: string; amountMinor: bigint; currency: string; date: string }

const MATCH_WEIGHTS = { amount: 0.5, merchant: 0.3, date: 0.2 }
export const DUPLICATE_THRESHOLD = 0.9

function daysBetween(isoA: string, isoB: string): number {
  const a = new Date(`${isoA}T00:00:00Z`).getTime()
  const b = new Date(`${isoB}T00:00:00Z`).getTime()
  return Math.round(Math.abs(a - b) / 86400000)
}

function dateScore(days: number): number {
  if (days === 0) return 1
  if (days <= 3) return 0.8
  if (days <= 7) return 0.5
  if (days <= 14) return 0.2
  return 0
}

function matchScore(a: Matchable, b: Matchable): number {
  if (a.currency.toUpperCase() !== b.currency.toUpperCase()) return 0
  const hi = a.amountMinor > b.amountMinor ? a.amountMinor : b.amountMinor
  const lo = a.amountMinor > b.amountMinor ? b.amountMinor : a.amountMinor
  const diff = hi - lo
  const amount = hi === 0n ? 1 : 1 - Math.min(1, Number(diff) / Number(hi))
  const merchant = merchantSimilarity(a.merchant, b.merchant)
  const date = dateScore(daysBetween(a.date, b.date))
  return amount * MATCH_WEIGHTS.amount + merchant * MATCH_WEIGHTS.merchant + date * MATCH_WEIGHTS.date
}

export type DupExpense = { id: string; createdAt: string } & Matchable

// Canonical: expenseId = OLDER by createdAt (tie-break smaller id); the newer is
// duplicateExpenseId. Each unordered pair once; desc by score; >= threshold.
export function findDuplicatePairs(
  expenses: DupExpense[]
): Array<{ expenseId: string; duplicateExpenseId: string; score: number }> {
  const out: Array<{ expenseId: string; duplicateExpenseId: string; score: number }> = []
  for (let i = 0; i < expenses.length; i++) {
    for (let j = i + 1; j < expenses.length; j++) {
      const a = expenses[i]
      const b = expenses[j]
      const score = matchScore(a, b)
      if (score < DUPLICATE_THRESHOLD) continue
      const aOlder = a.createdAt < b.createdAt || (a.createdAt === b.createdAt && a.id < b.id)
      const older = aOlder ? a : b
      const newer = aOlder ? b : a
      out.push({ expenseId: older.id, duplicateExpenseId: newer.id, score })
    }
  }
  return out.sort((x, y) => y.score - x.score)
}
