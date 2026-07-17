export function AmountField({ value, focused = true, className = '' }: {
  value: string
  focused?: boolean
  className?: string
}) {
  return (
    <div className={`flex items-center justify-between rounded-md bg-white px-4 py-3.5 ${focused ? 'border-[1.5px] border-black' : 'border border-border-input'} ${className}`}>
      <span className="text-[14px] font-semibold text-black">{value}</span>
      <span className="h-[18px] w-2 bg-lime" />
    </div>
  )
}
