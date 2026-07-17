'use client'

import { useState } from 'react'
import { SegmentedTabs } from '@/components/ui/segmented-tabs'

const TABS = [
  { value: 'categories', label: 'Categories Budget' },
  { value: 'goals', label: 'Financial Goal' },
]

export type BudgetTab = 'categories' | 'goals'

interface BudgetTabsProps {
  categoriesContent: React.ReactNode
  goalsContent: React.ReactNode
}

/**
 * Client wrapper that drives the two-tab layout for /budgets.
 * Local state (not URL params) because the Goals tab is a static placeholder
 * with no data — polluting the URL with a tab param offers no benefit.
 */
export function BudgetTabs({ categoriesContent, goalsContent }: BudgetTabsProps) {
  const [active, setActive] = useState<BudgetTab>('categories')

  return (
    <div className="flex flex-col gap-6">
      <SegmentedTabs
        options={TABS}
        value={active}
        onChange={(v) => setActive(v as BudgetTab)}
        variant="white"
      />
      {active === 'categories' ? categoriesContent : goalsContent}
    </div>
  )
}
