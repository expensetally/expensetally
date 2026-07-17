'use client'

import { SearchInput, SelectField, AmountField } from '@/components/ui'

export function InputsDemo() {
  return (
    <div className="flex flex-col gap-3" style={{ maxWidth: 340 }}>
      <SearchInput placeholder="Search transactions" />
      <SelectField placeholder="Select category" />
      <AmountField value="$ 420.00" focused />
    </div>
  )
}
