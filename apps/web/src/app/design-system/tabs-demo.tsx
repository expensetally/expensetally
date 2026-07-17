'use client'

import { useState } from 'react'
import { SegmentedTabs } from '@/components/ui'

const TAB_OPTIONS = [
  { value: 'overview', label: 'Overview' },
  { value: 'analytics', label: 'Analytics' },
  { value: 'reports', label: 'Reports' },
]

export function TabsDemo() {
  const [active, setActive] = useState('overview')
  return <SegmentedTabs options={TAB_OPTIONS} value={active} onChange={setActive} />
}
