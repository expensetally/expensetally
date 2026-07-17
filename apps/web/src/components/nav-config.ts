import type { IconName } from './ui/icon'

export interface NavItemDef {
  label: string
  href: string
  icon: IconName
}

export const NAV_ITEMS: NavItemDef[] = [
  { label: 'Dashboard', href: '/dashboard', icon: 'layout-dashboard' },
  { label: 'Expenses', href: '/expenses', icon: 'receipt' },
  { label: 'Budget & Goals', href: '/budgets', icon: 'target' },
  { label: 'Reports', href: '/reports', icon: 'chart-pie' },
  { label: 'Cards', href: '/cards', icon: 'credit-card' },
  { label: 'AI Assistant', href: '/ai', icon: 'bot' },
]

export const SETTINGS_ITEM: NavItemDef = {
  label: 'Settings',
  href: '/settings',
  icon: 'settings',
}
