// Lockstep copy of the exponent logic in packages/core/src/money.ts — the Deno
// runtime cannot import the pnpm workspace package. Keep in lockstep.
const ZERO_DIGIT = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'XOF', 'XAF'])
const THREE_DIGIT = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND', 'IQD', 'LYD'])

export function minorUnitDigits(currency: string): number {
  const c = currency.toUpperCase()
  if (ZERO_DIGIT.has(c)) return 0
  if (THREE_DIGIT.has(c)) return 3
  return 2
}

export function decimalToMinor(decimal: number, currency: string): number {
  return Math.round(decimal * 10 ** minorUnitDigits(currency))
}
