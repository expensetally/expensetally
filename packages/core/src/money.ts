export class MoneyParseError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'MoneyParseError'
  }
}

// ISO 4217 currencies with non-2 minor-unit exponents (the common ones we handle).
const ZERO_DIGIT = new Set(['JPY', 'KRW', 'VND', 'CLP', 'ISK', 'XOF', 'XAF'])
const THREE_DIGIT = new Set(['BHD', 'KWD', 'OMR', 'JOD', 'TND', 'IQD', 'LYD'])

export function minorUnitDigits(currency: string): number {
  const c = currency.toUpperCase()
  if (ZERO_DIGIT.has(c)) return 0
  if (THREE_DIGIT.has(c)) return 3
  return 2
}

export function parseAmountToMinor(input: string, currency: string): bigint {
  const digits = minorUnitDigits(currency)
  // strip currency symbols and spaces (but keep commas and minus for validation)
  const withCommas = input.replace(/[^\d.,\-]/g, '')
  // if commas are present, they must be valid thousands separators
  if (withCommas.includes(',')) {
    if (!/^-?\d{1,3}(,\d{3})+(\.\d+)?$/.test(withCommas)) {
      throw new MoneyParseError(`Not a valid amount: "${input}"`)
    }
  }
  // now strip commas to get a pure decimal string
  const cleaned = withCommas.replace(/,/g, '')
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(cleaned)
  if (!m) {
    throw new MoneyParseError(`Not a valid amount: "${input}"`)
  }
  const [, sign, whole, frac = ''] = m
  if (frac.length > digits) {
    throw new MoneyParseError(`${currency} allows ${digits} decimal places, got "${input}"`)
  }
  const minor = BigInt(whole + frac.padEnd(digits, '0'))
  return sign ? -minor : minor
}

export function formatMinor(amountMinor: bigint, currency: string, locale = 'en-US'): string {
  const digits = minorUnitDigits(currency)
  const negative = amountMinor < 0n
  const abs = negative ? -amountMinor : amountMinor
  const s = abs.toString().padStart(digits + 1, '0')
  const whole = s.slice(0, s.length - digits) || '0'
  const frac = digits > 0 ? `.${s.slice(s.length - digits)}` : ''
  const fmt = new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })
  // Intl.NumberFormat.format accepts a decimal string (StringNumericLiteral);
  // the cast is for older TS lib types. Never convert amounts through float math.
  return fmt.format(`${negative ? '-' : ''}${whole}${frac}` as unknown as number)
}

export function addMinor(...amounts: bigint[]): bigint {
  return amounts.reduce((a, b) => a + b, 0n)
}
