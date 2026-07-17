import { Icon } from './icon'

interface Column<T> {
  key: string
  header: React.ReactNode
  align?: 'left' | 'right'
  render: (row: T) => React.ReactNode
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  selectable?: boolean
  selectedKeys?: Set<string>
  onToggleSelect?: (key: string) => void
}

export function DataTable<T>({ columns, rows, rowKey, selectable = false, selectedKeys, onToggleSelect }: DataTableProps<T>) {
  const gridCols = `${selectable ? '40px ' : ''}2fr ${columns.slice(1).map(() => '1fr').join(' ')}`
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="grid items-center bg-cream px-5 py-3 text-[12px] font-semibold tracking-[0.04em] text-muted" style={{ gridTemplateColumns: gridCols }}>
        {selectable && <span />}
        {columns.map((c) => (
          <span key={c.key} className={c.align === 'right' ? 'text-right' : ''}>{c.header}</span>
        ))}
      </div>
      {rows.map((row) => {
        const key = rowKey(row)
        const selected = selectedKeys?.has(key) ?? false
        return (
          <div key={key} className="grid items-center border-t border-divider px-5" style={{ gridTemplateColumns: gridCols, minHeight: 52 }}>
            {selectable && (
              <button
                role="checkbox"
                aria-checked={selected}
                onClick={() => onToggleSelect?.(key)}
                className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] ${selected ? 'bg-lime border-[1.5px] border-lime' : 'border-[1.5px] border-checkbox-idle'}`}
              >
                {selected && <Icon name="check" size={12} strokeWidth={3} className="text-black" />}
              </button>
            )}
            {columns.map((c) => (
              <span key={c.key} className={`text-[14px] ${c.align === 'right' ? 'text-right' : ''}`}>{c.render(row)}</span>
            ))}
          </div>
        )
      })}
    </div>
  )
}
