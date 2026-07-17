import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { SegmentedTabs } from './segmented-tabs'

const OPTS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

describe('SegmentedTabs', () => {
  it('marks the active option with aria-selected and the charcoal pill', () => {
    render(<SegmentedTabs options={OPTS} value="weekly" onChange={() => {}} />)
    const active = screen.getByRole('tab', { name: 'Weekly' })
    expect(active.getAttribute('aria-selected')).toBe('true')
    expect(active.className).toContain('bg-charcoal')
  })
  it('calls onChange with the clicked value', () => {
    const onChange = vi.fn()
    render(<SegmentedTabs options={OPTS} value="weekly" onChange={onChange} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Monthly' }))
    expect(onChange).toHaveBeenCalledWith('monthly')
  })
})
