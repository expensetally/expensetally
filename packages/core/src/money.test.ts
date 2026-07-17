import { describe, it, expect } from 'vitest'
import { parseAmountToMinor, formatMinor, addMinor, minorUnitDigits, MoneyParseError } from './money'

describe('minorUnitDigits', () => {
  it('is 2 for USD/EUR, 0 for JPY, 3 for BHD', () => {
    expect(minorUnitDigits('USD')).toBe(2)
    expect(minorUnitDigits('EUR')).toBe(2)
    expect(minorUnitDigits('JPY')).toBe(0)
    expect(minorUnitDigits('BHD')).toBe(3)
  })
  it('handles lowercase currency codes', () => {
    expect(minorUnitDigits('jpy')).toBe(0)
  })
})

describe('parseAmountToMinor', () => {
  it('parses decimal strings to minor units', () => {
    expect(parseAmountToMinor('12.34', 'USD')).toBe(1234n)
    expect(parseAmountToMinor('0.05', 'USD')).toBe(5n)
    expect(parseAmountToMinor('1200', 'JPY')).toBe(1200n)
    expect(parseAmountToMinor('1.234', 'BHD')).toBe(1234n)
  })
  it('accepts thousands separators and currency symbols', () => {
    expect(parseAmountToMinor('1,234.56', 'USD')).toBe(123456n)
    expect(parseAmountToMinor('$12.34', 'USD')).toBe(1234n)
  })
  it('rejects too many decimal places for the currency', () => {
    expect(() => parseAmountToMinor('1.234', 'USD')).toThrow(MoneyParseError)
    expect(() => parseAmountToMinor('1.5', 'JPY')).toThrow(MoneyParseError)
  })
  it('rejects garbage, empty, and negative-sign-only input', () => {
    for (const bad of ['', 'abc', '-', '1.2.3', 'NaN', 'Infinity']) {
      expect(() => parseAmountToMinor(bad, 'USD')).toThrow(MoneyParseError)
    }
  })
  it('rejects malformed thousands separators', () => {
    expect(() => parseAmountToMinor('1,2', 'USD')).toThrow(MoneyParseError)
    expect(() => parseAmountToMinor('12,34.56', 'USD')).toThrow(MoneyParseError)
  })
  it('still accepts well-formed separators', () => {
    expect(parseAmountToMinor('1,234,567.89', 'USD')).toBe(123456789n)
  })
  it('parses negative amounts (refunds)', () => {
    expect(parseAmountToMinor('-4.20', 'USD')).toBe(-420n)
  })
})

describe('formatMinor', () => {
  it('formats with currency symbol and correct digits', () => {
    expect(formatMinor(1234n, 'USD', 'en-US')).toBe('$12.34')
    expect(formatMinor(1200n, 'JPY', 'en-US')).toBe('¥1,200')
    expect(formatMinor(-420n, 'USD', 'en-US')).toBe('-$4.20')
  })
  it('formats zero amount', () => {
    expect(formatMinor(0n, 'USD', 'en-US')).toBe('$0.00')
  })
})

describe('addMinor', () => {
  it('sums bigints exactly, including values beyond Number.MAX_SAFE_INTEGER', () => {
    expect(addMinor(1n, 2n, 3n)).toBe(6n)
    expect(addMinor(9007199254740993n, 2n)).toBe(9007199254740995n)
    expect(addMinor()).toBe(0n)
  })
})
