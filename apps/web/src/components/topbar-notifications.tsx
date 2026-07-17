'use client'

import { useRef, useState, useEffect } from 'react'
import { Icon } from './ui/icon'

// ---------------------------------------------------------------------------
// Mock notification data — placeholder/preview only, not live data
// ---------------------------------------------------------------------------
interface MockNotification {
  id: string
  icon: 'receipt' | 'target' | 'layers' | 'check'
  title: string
  body: string
  timestamp: string
  read: boolean
}

const MOCK_NOTIFICATIONS: MockNotification[] = [
  {
    id: '1',
    icon: 'receipt',
    title: 'Receipt captured',
    body: 'Starbucks · $6.40',
    timestamp: '2 min ago',
    read: false,
  },
  {
    id: '2',
    icon: 'target',
    title: 'Budget 90% reached',
    body: 'Dining Out · $180 of $200',
    timestamp: '1 hr ago',
    read: false,
  },
  {
    id: '3',
    icon: 'layers',
    title: 'Possible duplicate found',
    body: 'Amazon · $49.99 — Jul 14',
    timestamp: '3 hr ago',
    read: false,
  },
  {
    id: '4',
    icon: 'check',
    title: 'Monthly summary ready',
    body: 'June 2026 · 84 transactions',
    timestamp: 'Yesterday',
    read: true,
  },
]

const ICON_BG: Record<MockNotification['icon'], string> = {
  'receipt': 'bg-lime',
  'target': 'bg-alert/15',
  'layers': 'bg-powder-blue',
  'check': 'bg-cream',
}
const ICON_COLOR: Record<MockNotification['icon'], string> = {
  'receipt': 'text-black',
  'target': 'text-alert',
  'layers': 'text-black',
  'check': 'text-muted',
}

export function TopbarNotifications() {
  const [open, setOpen] = useState(false)
  const [notifications, setNotifications] = useState(MOCK_NOTIFICATIONS)
  const containerRef = useRef<HTMLDivElement>(null)

  const unreadCount = notifications.filter((n) => !n.read).length

  // Outside click close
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

  // Escape close
  useEffect(() => {
    if (!open) return
    function handleKey(e: KeyboardEvent) {
      if (e.key === 'Escape') setOpen(false)
    }
    document.addEventListener('keydown', handleKey)
    return () => document.removeEventListener('keydown', handleKey)
  }, [open])

  function markAllRead() {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })))
  }

  return (
    <div ref={containerRef} className="relative">
      {/* Bell trigger */}
      <div className="relative h-[46px] w-[46px] shrink-0">
        <button
          type="button"
          aria-label="Notifications"
          aria-expanded={open}
          aria-haspopup="dialog"
          className="flex h-[46px] w-[46px] items-center justify-center rounded-full bg-white border border-border cursor-pointer"
          onClick={() => setOpen((v) => !v)}
        >
          <Icon name="bell" size={19} className="text-black" />
        </button>
        {/* Lime unread dot — hidden when all read */}
        {unreadCount > 0 && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-[11px] top-[10px] h-2 w-2 rounded-full bg-lime ring-2 ring-white"
          />
        )}
      </div>

      {/* Notifications panel */}
      {open && (
        <div
          role="dialog"
          aria-label="Notifications"
          className="absolute right-0 top-[calc(100%+8px)] z-50 w-[360px] rounded-xl bg-white border border-border shadow-l2 overflow-hidden"
        >
          {/* Panel header */}
          <div className="flex items-center justify-between px-5 py-4 border-b border-divider">
            <span className="text-[15px] font-semibold text-black">Notifications</span>
            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <span className="text-[12px] font-semibold text-white bg-charcoal rounded-pill px-2.5 py-0.5">
                  {unreadCount}
                </span>
              )}
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={markAllRead}
                  className="text-[12px] text-muted-text hover:text-black transition-colors cursor-pointer"
                >
                  Mark all read
                </button>
              )}
            </div>
          </div>

          {/* Notification rows */}
          <ul className="divide-y divide-divider-row">
            {notifications.map((n) => (
              <li
                key={n.id}
                className={`flex items-start gap-3 px-5 py-4 transition-colors ${n.read ? 'opacity-60' : 'bg-white'}`}
              >
                {/* Icon bubble */}
                <div
                  className={`mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full ${ICON_BG[n.icon]}`}
                >
                  <Icon name={n.icon} size={16} className={ICON_COLOR[n.icon]} />
                </div>
                {/* Text */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold text-black truncate">{n.title}</span>
                    <span className="text-[11px] text-label shrink-0">{n.timestamp}</span>
                  </div>
                  <p className="text-[12px] text-muted-text truncate">{n.body}</p>
                </div>
                {/* Unread indicator */}
                {!n.read && (
                  <span aria-hidden="true" className="mt-2 h-2 w-2 shrink-0 rounded-full bg-lime" />
                )}
              </li>
            ))}
          </ul>

          {/* Footer note */}
          <div className="px-5 py-3 border-t border-divider bg-cream">
            <p className="text-[11px] text-label text-center">
              Preview only — notifications are not live
            </p>
          </div>
        </div>
      )}
    </div>
  )
}
