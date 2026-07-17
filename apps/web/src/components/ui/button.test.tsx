import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Button } from './button'

describe('Button', () => {
  it('renders the label', () => {
    render(<Button variant="primary">Add Expense</Button>)
    expect(screen.getByRole('button', { name: 'Add Expense' })).toBeDefined()
  })
  it('applies the primary charcoal background class', () => {
    render(<Button variant="primary">X</Button>)
    expect(screen.getByRole('button').className).toContain('bg-charcoal')
  })
  it('applies the accent lime background class', () => {
    render(<Button variant="accent">X</Button>)
    expect(screen.getByRole('button').className).toContain('bg-lime')
  })
})
