/**
 * NAV_ITEMS — canonical 5-tab navigation config.
 *
 * NOTE (Phase 3b): The route for Home is a placeholder ('/') and will be
 * finalised when screens are rewired to the new 5-key nav in Phase 3b.
 */

export type NavKey = 'home' | 'expenses' | 'budgets' | 'reports' | 'ai'

export interface NavItem {
  key: NavKey
  label: string
  icon: 'house' | 'wallet' | 'circle-dollar-sign' | 'chart-pie' | 'bot'
  route: string
}

export const NAV_ITEMS: NavItem[] = [
  { key: 'home',     label: 'Home',         icon: 'house',              route: '/' },          // TODO 3b: resolve final route
  { key: 'expenses', label: 'Expenses',     icon: 'wallet',             route: '/expenses' },
  { key: 'budgets',  label: 'Budgets',      icon: 'circle-dollar-sign', route: '/budgets' },
  { key: 'reports',  label: 'Reports',      icon: 'chart-pie',          route: '/reports' },
  { key: 'ai',       label: 'AI Assistant', icon: 'bot',                route: '/ai' },
]
