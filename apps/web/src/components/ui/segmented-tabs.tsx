'use client'

interface Option { value: string; label: string }

export function SegmentedTabs({ options, value, onChange, variant = 'cream', className = '' }: {
  options: Option[]
  value: string
  onChange: (value: string) => void
  variant?: 'cream' | 'white'
  className?: string
}) {
  const track = variant === 'cream' ? 'bg-cream' : 'bg-white border border-border'
  return (
    <div role="tablist" className={`inline-flex gap-2 rounded-pill p-1.5 ${track} ${className}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`rounded-pill px-5 py-2.5 text-[14px] cursor-pointer ${active ? 'bg-charcoal text-white font-semibold' : 'text-nav-idle font-medium'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
