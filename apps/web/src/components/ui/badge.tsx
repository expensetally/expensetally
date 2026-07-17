type BadgeVariant = 'positive' | 'alert' | 'black' | 'tooltip' | 'percent'

const VARIANT: Record<BadgeVariant, string> = {
  positive: 'bg-positive text-white',
  alert: 'bg-alert text-white',
  black: 'bg-black text-white',
  percent: 'bg-black text-white',
  tooltip: 'bg-white text-black shadow-l2',
}

export function Badge({ variant = 'black', children, className = '' }: {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}) {
  return (
    <span className={`inline-flex items-center rounded-pill px-[14px] py-[7px] text-[13px] font-semibold ${VARIANT[variant]} ${className}`}>
      {children}
    </span>
  )
}
