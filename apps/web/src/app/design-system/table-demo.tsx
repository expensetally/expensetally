'use client'

import { useState } from 'react'
import { DataTable } from '@/components/ui'

type ExpenseRow = {
  id: string
  merchant: string
  category: string
  date: string
  amount: string
}

const TABLE_ROWS: ExpenseRow[] = [
  { id: '1', merchant: 'Whole Foods', category: 'Grocery', date: 'Jul 14, 2026', amount: '−$42.80' },
  { id: '2', merchant: 'Netflix', category: 'Entertainment', date: 'Jul 13, 2026', amount: '−$15.99' },
  { id: '3', merchant: 'City Transit', category: 'Transport', date: 'Jul 12, 2026', amount: '−$3.50' },
]

const TABLE_COLUMNS = [
  { key: 'merchant', header: 'MERCHANT', render: (r: ExpenseRow) => <span className="text-[15px] font-semibold">{r.merchant}</span> },
  { key: 'category', header: 'CATEGORY', render: (r: ExpenseRow) => <span className="text-[14px] text-nav-idle">{r.category}</span> },
  { key: 'date', header: 'DATE', render: (r: ExpenseRow) => <span className="text-[14px] text-muted">{r.date}</span> },
  { key: 'amount', header: 'AMOUNT', align: 'right' as const, render: (r: ExpenseRow) => <span className="text-[15px] font-semibold">{r.amount}</span> },
]

export function TableDemo() {
  const [selected, setSelected] = useState<Set<string>>(new Set(['1']))

  function toggle(key: string) {
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(key)) next.delete(key)
      else next.add(key)
      return next
    })
  }

  return (
    <DataTable<ExpenseRow>
      columns={TABLE_COLUMNS}
      rows={TABLE_ROWS}
      rowKey={(r) => r.id}
      selectable
      selectedKeys={selected}
      onToggleSelect={toggle}
    />
  )
}
