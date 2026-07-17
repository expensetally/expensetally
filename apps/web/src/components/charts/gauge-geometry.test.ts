import { describe, it, expect } from 'vitest'
import { computeGaugeVals } from './gauge-geometry'

describe('computeGaugeVals', () => {
  it('returns three wedge paths and pill coordinates', () => {
    const v = computeGaugeVals()
    expect(v.w1.startsWith('M130,140')).toBe(true) // wedge starts at center (cx,cy defaults 130,140)
    expect(v.w2).toContain('A118 118') // arc radius R=118
    expect(typeof v.ptx).toBe('string')
  })
  it('honors a custom gap without producing NaN', () => {
    const v = computeGaugeVals({ gap: 4 })
    expect(v.w1.includes('NaN')).toBe(false)
    expect(v.w3.includes('NaN')).toBe(false)
  })
})
