'use client'

import { useRef, useState, useEffect, useCallback } from 'react'
import { useRouter } from 'next/navigation'
import { SearchInput } from './ui/search-input'
import { Icon } from './ui/icon'

const RECENT_SEARCHES = ['Uber', 'Starbucks', 'Amazon', 'Notion']

export function TopbarSearch() {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const router = useRouter()
  const containerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)

  // Close on outside click
  useEffect(() => {
    if (!open) return
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClick)
    return () => document.removeEventListener('mousedown', handleClick)
  }, [open])

  // Close on Escape
  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  // Focus the real input inside SearchInput when panel opens
  useEffect(() => {
    if (!open) return
    // Wait a tick for the panel to mount, then focus
    const id = setTimeout(() => {
      const el = containerRef.current?.querySelector<HTMLInputElement>('input')
      el?.focus()
    }, 30)
    return () => clearTimeout(id)
  }, [open])

  const navigate = useCallback(
    (q: string) => {
      const trimmed = q.trim()
      if (!trimmed) return
      setOpen(false)
      setTerm('')
      router.push('/expenses?q=' + encodeURIComponent(trimmed))
    },
    [router],
  )

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    navigate(term)
  }

  function handleKeyDown(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Enter') {
      navigate(term)
    }
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Trigger pill — matches existing Topbar search pill sizing */}
      <button
        type="button"
        aria-label="Open search"
        aria-expanded={open}
        aria-haspopup="dialog"
        onClick={() => setOpen((v) => !v)}
        className="flex items-center gap-2.5 rounded-pill bg-white border border-border px-4 py-3.5 w-[260px] text-[14px] text-muted cursor-pointer hover:border-border-input transition-colors"
      >
        <Icon name="search" size={18} className="text-muted shrink-0" />
        <span className="flex-1 text-left">Search transactions</span>
      </button>

      {/* Search panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Search expenses"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[380px] rounded-xl bg-white border border-border shadow-l2 p-4 flex flex-col gap-3"
        >
          {/* Controlled search input */}
          <form onSubmit={handleSubmit}>
            <SearchInput
              value={term}
              onChange={setTerm}
              placeholder="Search expenses by merchant…"
              className="w-full"
            />
          </form>

          {/* Hint */}
          <p className="text-[12px] text-muted-text px-1">
            Search your expenses — press Enter to filter the full Expenses list.
          </p>

          {/* Recent search chips (illustrative / mock) */}
          <div className="flex flex-wrap gap-2">
            <span className="text-[11px] font-semibold text-label uppercase tracking-wide self-center mr-1">
              Recent
            </span>
            {RECENT_SEARCHES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => navigate(q)}
                className="inline-flex items-center gap-1.5 rounded-pill bg-cream border border-border px-3 py-1.5 text-[13px] text-black hover:bg-white transition-colors"
              >
                <Icon name="clock" size={13} className="text-muted" />
                {q}
              </button>
            ))}
          </div>

          {/* Go button */}
          {term.trim() && (
            <button
              type="button"
              onClick={() => navigate(term)}
              className="mt-1 self-start inline-flex items-center gap-2 rounded-pill bg-charcoal text-white px-5 h-10 text-[14px] font-semibold"
            >
              <Icon name="search" size={15} className="text-white" />
              Search "{term.trim()}"
            </button>
          )}
        </div>
      )}
    </div>
  )
}
