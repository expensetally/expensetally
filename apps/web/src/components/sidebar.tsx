import { signOut } from '@/app/sign-in/actions'
import { Icon } from './ui/icon'
import { Avatar } from './ui/avatar'
import { NavItem } from './nav-item'
import { NAV_ITEMS, SETTINGS_ITEM } from './nav-config'

export interface SidebarUser {
  name: string
  email: string
  initial: string
}

export function Sidebar({ user }: { user: SidebarUser }) {
  return (
    <aside className="flex h-screen w-[264px] shrink-0 flex-col bg-white border-r border-border px-5 py-[26px]">
      {/* Wordmark */}
      <div className="flex items-center gap-[11px] px-2 pb-[26px]">
        <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-lime">
          <Icon name="wallet" size={21} className="text-black" />
        </div>
        <span className="text-[20px] font-bold tracking-[-0.02em]">Expense Tally</span>
      </div>

      {/* MENU eyebrow */}
      <div className="px-3 pb-2 pt-2 text-[11px] font-semibold tracking-[0.06em] text-label">
        MENU
      </div>

      {/* Main nav */}
      <nav aria-label="Main navigation" className="flex flex-col gap-1">
        {NAV_ITEMS.map((item) => (
          <NavItem key={item.href} {...item} />
        ))}
      </nav>

      {/* Bottom section: Settings + user chip */}
      <div className="mt-auto flex flex-col gap-1">
        <NavItem {...SETTINGS_ITEM} />

        {/* User chip */}
        <form action={signOut}>
          <button
            type="submit"
            className="flex w-full items-center gap-[11px] rounded-2xl bg-cream p-3 mt-2 text-left hover:opacity-90 transition-opacity"
          >
            <Avatar tone="lime" size={40}>
              {user.initial}
            </Avatar>
            <div className="min-w-0 flex-1">
              <div className="text-[14px] font-semibold leading-tight">{user.name}</div>
              <div className="truncate text-[12px] text-muted">{user.email}</div>
            </div>
            <Icon name="chevron-right" size={16} className="shrink-0 text-muted" />
          </button>
        </form>
      </div>
    </aside>
  )
}
