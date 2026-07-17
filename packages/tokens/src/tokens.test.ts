import { describe, it, expect } from 'vitest'
import { colors, radius, elevation, icons, buildTokensCss } from './index'

describe('design tokens pinned to source', () => {
  it('brand + surface colors match the .dc.html', () => {
    expect(colors.lime).toBe('#E7FE55')
    expect(colors.powderBlue).toBe('#C5E9F0')
    expect(colors.pageBg).toBe('#E9E9E2')
    expect(colors.cream).toBe('#F4F4EC')
    expect(colors.white).toBe('#FFFFFF')
    expect(colors.black).toBe('#1A1A1A')
    expect(colors.charcoal).toBe('#2B2B2B')
  })

  it('functional colors match the .dc.html', () => {
    expect(colors.positive).toBe('#1C9E77')
    expect(colors.alert).toBe('#EF5A2A')
    expect(colors.muted).toBe('#8A8A82')
    expect(colors.mutedText).toBe('#6F7168') // approved AA-safe deviation
  })

  it('radius + elevation scales match the .dc.html', () => {
    expect(radius.pill).toBe(9999)
    expect(radius.card).toBe(26)
    expect(elevation.l2).toBe('0 8px 24px rgba(0,0,0,0.08)')
  })

  it('icon metadata is present', () => {
    expect(icons.defaultStroke).toBe(1.8)
    expect(icons.names).toContain('wallet')
    expect(icons.names).toContain('hand-coins')
  })

  it('generated CSS carries the new tokens and the legacy var names', () => {
    const css = buildTokensCss()
    expect(css).toContain('--color-lime: #E7FE55;')
    expect(css).toContain('--et-bg: #E9E9E2;')      // legacy name, new value
    expect(css).toContain('--et-pill: #2B2B2B;')    // primary button charcoal
    expect(css).toContain('--et-muted: #6F7168;')   // AA-safe
    expect(css).toContain('--color-border: #ECECE4;')
    expect(css).toContain('--color-label: #A0A098;')
    expect(css).toContain('--color-nav-idle: #4A4A42;')
    expect(css).toContain('--radius-card: 26px;')
    expect(css).toContain('--color-checkbox-idle: #D4D4CC;')
    expect(css).toContain('--color-lime-a15: rgba(231,254,85,0.15);')
  })
})
