import { Icon } from './icon'

export function SelectField({ value, placeholder = 'Select category', onClick, className = '' }: {
  value?: string
  placeholder?: string
  onClick?: () => void
  className?: string
}) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center justify-between rounded-md bg-cream px-4 py-3.5 text-left ${className}`}>
      <span className={`text-[14px] ${value ? 'text-black font-semibold' : 'text-muted'}`}>{value ?? placeholder}</span>
      <Icon name="chevron-down" size={18} className="text-black" />
    </button>
  )
}
