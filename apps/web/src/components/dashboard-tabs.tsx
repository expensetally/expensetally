'use client'

import { useRouter, useSearchParams } from 'next/navigation'
import { SegmentedTabs } from '@/components/ui/segmented-tabs'

type TabValue = 'weekly' | 'monthly' | 'yearly'

const TABS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'yearly', label: 'Yearly' },
]

/** Compute from/to range strings for a given tab relative to today. */
function rangeForTab(tab: TabValue, now: Date): { from: string; to: string } {
  const pad = (n: number) => String(n).padStart(2, '0')
  const isoDate = (d: Date) =>
    `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`

  if (tab === 'weekly') {
    // ISO week: Mon–Sun. Compute start-of-week (Monday).
    const dow = now.getDay() // 0=Sun, 1=Mon, …
    const daysFromMon = dow === 0 ? 6 : dow - 1
    const mon = new Date(now)
    mon.setDate(now.getDate() - daysFromMon)
    const sun = new Date(mon)
    sun.setDate(mon.getDate() + 7) // exclusive upper bound (next Monday)
    return { from: isoDate(mon), to: isoDate(sun) }
  }

  if (tab === 'yearly') {
    const y = now.getFullYear()
    return { from: `${y}-01-01`, to: `${y + 1}-01-01` }
  }

  // monthly (default)
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const nextM = m === 12 ? 1 : m + 1
  const nextY = m === 12 ? y + 1 : y
  return {
    from: `${y}-${pad(m)}-01`,
    to: `${nextY}-${pad(nextM)}-01`,
  }
}

/** Infer the active tab from current search params (from/to). */
function inferTab(from: string | null, to: string | null, now: Date): TabValue {
  if (!from || !to) return 'monthly'

  // Weekly: from is a Monday and span is 7 days
  const fromDate = new Date(from)
  const toDate = new Date(to)
  const days = Math.round((toDate.getTime() - fromDate.getTime()) / 86400000)
  if (days === 7) return 'weekly'

  // Yearly: span is ~365/366 days and starts Jan 1
  if (from.endsWith('-01-01') && to.endsWith('-01-01')) return 'yearly'

  return 'monthly'
}

export function DashboardTabs() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const now = new Date()

  const from = searchParams.get('from')
  const to = searchParams.get('to')
  const activeTab = inferTab(from, to, now)

  function handleChange(v: string) {
    const tab = v as TabValue
    const range = rangeForTab(tab, now)
    const params = new URLSearchParams({ from: range.from, to: range.to })
    router.push(`/dashboard?${params.toString()}`)
  }

  return (
    <SegmentedTabs
      options={TABS}
      value={activeTab}
      onChange={handleChange}
      variant="white"
    />
  )
}
