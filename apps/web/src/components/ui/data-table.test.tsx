import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { DataTable } from './data-table'

interface Row { id: string; merchant: string }
const rows: Row[] = [{ id: 'a', merchant: 'Whole Foods' }, { id: 'b', merchant: 'Netflix' }]
const columns = [{ key: 'merchant', header: 'MERCHANT', render: (r: Row) => r.merchant }]

describe('DataTable', () => {
  it('renders headers and rows', () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />)
    expect(screen.getByText('MERCHANT')).toBeDefined()
    expect(screen.getByText('Whole Foods')).toBeDefined()
  })
  it('toggles selection when a checkbox is clicked', () => {
    const onToggle = vi.fn()
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selectedKeys={new Set()} onToggleSelect={onToggle} />)
    fireEvent.click(screen.getAllByRole('checkbox')[0])
    expect(onToggle).toHaveBeenCalledWith('a')
  })
  it('marks a selected row checkbox as checked', () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selectedKeys={new Set(['a'])} onToggleSelect={() => {}} />)
    expect((screen.getAllByRole('checkbox')[0] as HTMLElement).getAttribute('aria-checked')).toBe('true')
  })
})
