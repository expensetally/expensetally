import { z } from 'zod'
import { minorUnitDigits, MoneyParseError } from './money'

export const CONFIDENCE_THRESHOLD = 0.7

const confident = <T extends z.ZodTypeAny>(value: T) =>
  z.object({ value, confidence: z.number().min(0).max(1) })

export const extractedFieldsSchema = z.object({
  merchant: confident(z.string()).optional(),
  date: confident(z.string()).optional(),
  total_minor: confident(z.number().int()).optional(),
  tax_minor: confident(z.number().int()).optional(),
  currency: confident(z.string().length(3)).optional(),
  line_items: z
    .array(z.object({ description: z.string(), amount_minor: z.number().int() }))
    .optional(),
})
export type ExtractedFields = z.infer<typeof extractedFieldsSchema>

const CRITICAL = ['merchant', 'total_minor', 'date'] as const

export function needsReview(fields: ExtractedFields): boolean {
  return CRITICAL.some((key) => {
    const f = fields[key]
    return !f || f.confidence < CONFIDENCE_THRESHOLD
  })
}

export function decimalToMinor(decimal: string | number, currency: string): bigint {
  const n = typeof decimal === 'number' ? decimal : Number(decimal)
  if (!Number.isFinite(n)) throw new MoneyParseError(`Not a numeric amount: "${decimal}"`)
  const digits = minorUnitDigits(currency)
  // scale in float only to find the nearest integer, then hand to BigInt —
  // provider decimals are small (receipt totals), far inside float precision
  return BigInt(Math.round(n * 10 ** digits))
}
