import { describe, it, expect } from 'vitest'
import { computeGaugeVals } from './gauge'

describe('computeGaugeVals', () => {
  it('returns three wedge paths from the center with arc radius 118', () => {
    const v = computeGaugeVals()
    expect(v.w1.startsWith('M130,140')).toBe(true)
    expect(v.w2).toContain('A118 118')
  })
  it('never produces NaN with a custom gap', () => {
    const v = computeGaugeVals({ gap: 4 })
    expect(v.w1.includes('NaN')).toBe(false)
    expect(v.w3.includes('NaN')).toBe(false)
  })
})
