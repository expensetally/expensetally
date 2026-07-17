'use client'

import { usePathname } from 'next/navigation'
import { Button } from './ui/button'
import { NAV_ITEMS, SETTINGS_ITEM } from './nav-config'
import { TopbarSearch } from './topbar-search'
import { TopbarNotifications } from './topbar-notifications'

interface TopbarProps {
  /** Explicit title override. Unused when a nav route matches — pathname takes precedence. */
  title?: string
  subtitle?: string
}

/** Derive the page title from the current pathname by matching NAV_ITEMS + SETTINGS_ITEM. */
function useDerivedTitle(fallback: string): string {
  const pathname = usePathname()
  const all = [...NAV_ITEMS, SETTINGS_ITEM]
  // Match by href prefix (e.g. /expenses/123 → "Expenses")
  const match = all.find((item) => pathname.startsWith(item.href))
  return match?.label ?? fallback
}

export function Topbar({ title = 'Dashboard', subtitle }: TopbarProps) {
  const derivedTitle = useDerivedTitle(title)

  return (
    <header className="flex items-center gap-[18px] border-b border-border px-[30px] py-[22px] bg-white">
      {/* Title block */}
      <div>
        <div className="text-[22px] font-semibold tracking-[-0.01em]">{derivedTitle}</div>
        {subtitle && (
          <div className="text-[13px] text-muted">{subtitle}</div>
        )}
      </div>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Search — opens overlay panel, navigates to /expenses?q= on submit */}
      <TopbarSearch />

      {/* Notification bell — opens mock notifications panel */}
      <TopbarNotifications />

      {/* Add Expense */}
      <Button variant="primary" icon="plus" onClick={() => {}}>
        Add Expense
      </Button>
    </header>
  )
}
