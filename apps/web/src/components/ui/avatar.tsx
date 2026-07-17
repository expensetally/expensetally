type AvatarTone = 'lime' | 'powder' | 'black'

const TONE: Record<AvatarTone, string> = {
  lime: 'bg-lime text-black',
  powder: 'bg-powder-blue text-black',
  black: 'bg-black text-white',
}

export function Avatar({ tone = 'lime', size = 40, children, className = '' }: {
  tone?: AvatarTone
  size?: number
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-semibold ${TONE[tone]} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {children}
    </span>
  )
}
