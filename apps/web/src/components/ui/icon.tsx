import { icons as lucideIcons } from 'lucide-react'
import { icons as iconTokens } from '@expense-tally/tokens'

// Lucide-react exports PascalCase names; the tokens/design use kebab-case.
// Map kebab -> PascalCase (e.g. 'arrow-up-right' -> 'ArrowUpRight').
function toPascal(name: string): string {
  return name.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
}

// lucide-react renamed some icons after the design was authored; map the
// design's (kebab) name to the current PascalCase export where they differ,
// so the token names stay faithful to the design source.
const RENAMES: Record<string, string> = {
  'more-vertical': 'EllipsisVertical',
}

export type IconName = (typeof iconTokens.names)[number]

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}

export function Icon({ name, size = iconTokens.sizes.control, strokeWidth = iconTokens.defaultStroke, className }: IconProps) {
  const exportName = RENAMES[name] ?? toPascal(name)
  const Cmp = (lucideIcons as Record<string, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>>)[exportName]
  if (!Cmp) return null
  return <Cmp size={size} strokeWidth={strokeWidth} className={className} />
}
