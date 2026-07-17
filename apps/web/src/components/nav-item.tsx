'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Icon } from './ui/icon'
import type { NavItemDef } from './nav-config'

export function NavItem({ href, label, icon }: NavItemDef) {
  const pathname = usePathname()
  const isActive = pathname === href || pathname.startsWith(href + '/')

  return (
    <Link
      href={href}
      aria-current={isActive ? 'page' : undefined}
      className={
        isActive
          ? 'flex items-center gap-3 rounded-[14px] bg-black px-3.5 py-3 text-[15px] font-semibold text-white'
          : 'flex items-center gap-3 rounded-[14px] px-3.5 py-3 text-[15px] font-medium text-nav-idle hover:bg-cream transition-colors'
      }
    >
      <Icon name={icon} size={19} />
      {label}
    </Link>
  )
}
