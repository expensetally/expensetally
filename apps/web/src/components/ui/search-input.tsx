import { Icon } from './icon'

export function SearchInput({ value, onChange, placeholder = 'Search transactions', className = '' }: {
  value?: string
  onChange?: (v: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`flex items-center gap-2.5 rounded-pill bg-white border border-border px-4 py-3.5 ${className}`}>
      <Icon name="search" size={18} className="text-muted" />
      <input
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-[14px] text-black placeholder:text-muted outline-none"
      />
    </div>
  )
}
