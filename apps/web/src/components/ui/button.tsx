import { Icon, type IconName } from './icon'

type ButtonVariant = 'primary' | 'secondary' | 'accent'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-charcoal text-white',
  secondary: 'bg-white border border-border-input text-black',
  accent: 'bg-lime text-black',
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
}

export function Button({ variant = 'primary', icon, children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-pill px-[26px] h-12 text-[15px] font-semibold cursor-pointer disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={17} />}
      {children}
    </button>
  )
}
