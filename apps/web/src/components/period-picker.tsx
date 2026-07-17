'use client'

import { useRouter, useSearchParams, usePathname } from 'next/navigation'
import { useCallback } from 'react'

type Preset = 'this-month' | 'last-month' | 'custom'

function todayISO(): string {
  return new Date().toISOString().slice(0, 10)
}

function thisMonthRange(): { from: string; to: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const from = `${y}-${String(m).padStart(2, '0')}-01`
  // first day of next month
  const nextM = m === 12 ? 1 : m + 1
  const nextY = m === 12 ? y + 1 : y
  const to = `${nextY}-${String(nextM).padStart(2, '0')}-01`
  return { from, to }
}

function lastMonthRange(): { from: string; to: string } {
  const now = new Date()
  const y = now.getFullYear()
  const m = now.getMonth() + 1
  const prevM = m === 1 ? 12 : m - 1
  const prevY = m === 1 ? y - 1 : y
  const from = `${prevY}-${String(prevM).padStart(2, '0')}-01`
  const to = `${y}-${String(m).padStart(2, '0')}-01`
  return { from, to }
}

export function PeriodPicker() {
  const router = useRouter()
  const pathname = usePathname()
  const searchParams = useSearchParams()

  const currentFrom = searchParams.get('from') ?? ''
  const currentTo = searchParams.get('to') ?? ''

  // Determine active preset
  const thisMonth = thisMonthRange()
  const lastMonth = lastMonthRange()

  let activePreset: Preset = 'custom'
  if (!currentFrom && !currentTo) {
    activePreset = 'this-month'
  } else if (currentFrom === thisMonth.from && currentTo === thisMonth.to) {
    activePreset = 'this-month'
  } else if (currentFrom === lastMonth.from && currentTo === lastMonth.to) {
    activePreset = 'last-month'
  }

  const navigate = useCallback(
    (from: string, to: string) => {
      const params = new URLSearchParams(searchParams.toString())
      params.set('from', from)
      params.set('to', to)
      router.push(`${pathname}?${params.toString()}`)
    },
    [router, pathname, searchParams]
  )

  const clearParams = useCallback(() => {
    const params = new URLSearchParams(searchParams.toString())
    params.delete('from')
    params.delete('to')
    const qs = params.toString()
    router.push(qs ? `${pathname}?${qs}` : pathname)
  }, [router, pathname, searchParams])

  function pillClass(active: boolean) {
    return active
      ? 'rounded-full bg-[var(--et-pill)] px-4 py-1.5 text-sm font-medium text-[var(--et-surface)]'
      : 'rounded-full bg-[var(--et-surface)] px-4 py-1.5 text-sm text-[var(--et-ink)] ring-1 ring-[var(--et-ink)]/10 hover:bg-[var(--et-bg)] transition-colors'
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={() => (activePreset === 'this-month' ? clearParams() : navigate(thisMonth.from, thisMonth.to))}
        className={pillClass(activePreset === 'this-month')}
      >
        This month
      </button>
      <button
        type="button"
        onClick={() => navigate(lastMonth.from, lastMonth.to)}
        className={pillClass(activePreset === 'last-month')}
      >
        Last month
      </button>

      {/* Custom date range */}
      <div className="flex items-center gap-1.5">
        <span className="text-sm text-[var(--et-muted)]">From</span>
        <input
          type="date"
          value={activePreset === 'custom' ? currentFrom : ''}
          max={todayISO()}
          aria-label="Start date"
          onChange={(e) => {
            const from = e.target.value
            if (from) navigate(from, currentTo || todayISO())
          }}
          className="rounded-full bg-[var(--et-surface)] px-3 py-1.5 text-sm ring-1 ring-[var(--et-ink)]/10 focus:outline-none focus:ring-2 focus:ring-[var(--et-accent-deep)]"
        />
        <span className="text-sm text-[var(--et-muted)]">to</span>
        <input
          type="date"
          value={activePreset === 'custom' ? currentTo : ''}
          max={todayISO()}
          aria-label="End date"
          onChange={(e) => {
            const to = e.target.value
            if (to) navigate(currentFrom || '2020-01-01', to)
          }}
          className="rounded-full bg-[var(--et-surface)] px-3 py-1.5 text-sm ring-1 ring-[var(--et-ink)]/10 focus:outline-none focus:ring-2 focus:ring-[var(--et-accent-deep)]"
        />
      </div>
    </div>
  )
}
