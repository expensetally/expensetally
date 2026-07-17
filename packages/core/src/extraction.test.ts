import { describe, it, expect } from 'vitest'
import {
  extractedFieldsSchema,
  needsReview,
  decimalToMinor,
  CONFIDENCE_THRESHOLD,
} from './extraction'

const goodFields = {
  merchant: { value: 'Blue Bottle', confidence: 0.98 },
  date: { value: '2026-07-14', confidence: 0.95 },
  total_minor: { value: 1234, confidence: 0.99 },
  currency: { value: 'USD', confidence: 0.9 },
}

describe('extractedFieldsSchema', () => {
  it('accepts a complete extraction with confidences', () => {
    const r = extractedFieldsSchema.parse({
      ...goodFields,
      tax_minor: { value: 100, confidence: 0.8 },
      line_items: [{ description: 'Latte', amount_minor: 550 }],
    })
    expect(r.merchant?.value).toBe('Blue Bottle')
  })
  it('accepts partial extractions (all fields optional)', () => {
    expect(() => extractedFieldsSchema.parse({})).not.toThrow()
  })
  it('rejects confidences outside 0..1', () => {
    expect(() =>
      extractedFieldsSchema.parse({ merchant: { value: 'X', confidence: 1.2 } })
    ).toThrow()
  })
})

describe('needsReview', () => {
  it('is false when merchant, total, and date are all confident', () => {
    expect(needsReview(extractedFieldsSchema.parse(goodFields))).toBe(false)
  })
  it('is true when any critical field is below the threshold', () => {
    const low = { ...goodFields, merchant: { value: 'Blur', confidence: 0.5 } }
    expect(needsReview(extractedFieldsSchema.parse(low))).toBe(true)
  })
  it('is true when a critical field is missing entirely', () => {
    const { date: _date, ...missingDate } = goodFields
    expect(needsReview(extractedFieldsSchema.parse(missingDate))).toBe(true)
  })
  it('threshold is exactly 0.7 (EF mirrors this constant)', () => {
    expect(CONFIDENCE_THRESHOLD).toBe(0.7)
    const edge = { ...goodFields, total_minor: { value: 1, confidence: 0.7 } }
    expect(needsReview(extractedFieldsSchema.parse(edge))).toBe(false)
  })
})

describe('decimalToMinor', () => {
  it('converts provider decimals per currency exponent', () => {
    expect(decimalToMinor('12.34', 'USD')).toBe(1234n)
    expect(decimalToMinor(12.34, 'USD')).toBe(1234n)
    expect(decimalToMinor('1200', 'JPY')).toBe(1200n)
    expect(decimalToMinor('1.234', 'BHD')).toBe(1234n)
  })
  it('rounds half-up on float noise', () => {
    expect(decimalToMinor(12.345, 'USD')).toBe(1235n)
    expect(decimalToMinor(12.344999, 'USD')).toBe(1234n)
  })
  it('throws on non-numeric input', () => {
    expect(() => decimalToMinor('abc', 'USD')).toThrow()
  })
})
