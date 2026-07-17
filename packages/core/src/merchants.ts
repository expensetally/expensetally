// Canonicalizes merchant strings for merchant_rules lookups. The goal is a
// stable key across receipts and bank feeds, not perfect cleaning.
const PROCESSOR_PREFIX = /^(sq|tst|py|pp|sp|gpay)\s*\*\s*/i
const STORE_SUFFIX = /\s+(#\d+|f\d+|\d{2,})\s*$/i

export function normalizeMerchant(raw: string): string {
  let s = raw.trim().toLowerCase()
  s = s.replace(PROCESSOR_PREFIX, '')
  s = s.replace(STORE_SUFFIX, '')
  s = s.replace(/[''.]/g, '')
  s = s.replace(/\s+/g, ' ').trim()
  return s
}

export function findMerchantRule(
  rules: Array<{ merchant_normalized: string; category_id: string }>,
  merchant: string
): string | null {
  const key = normalizeMerchant(merchant)
  if (!key) return null
  return rules.find((r) => r.merchant_normalized === key)?.category_id ?? null
}
