import * as lucideIcons from 'lucide-react-native'
import { icons as iconTokens } from '@expense-tally/tokens'
import { theme } from '../../lib/theme'

function toPascal(name: string): string {
  return name.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
}

// lucide renamed some icons after the design was authored.
const RENAMES: Record<string, string> = { 'more-vertical': 'EllipsisVertical' }

export type IconName = (typeof iconTokens.names)[number]

interface IconProps {
  name: IconName
  size?: number
  color?: string
  strokeWidth?: number
}

export function Icon({ name, size = iconTokens.sizes.control, color = theme.ink, strokeWidth = iconTokens.defaultStroke }: IconProps) {
  const exportName = RENAMES[name] ?? toPascal(name)
  const Cmp = (lucideIcons as unknown as Record<string, React.ComponentType<{ size?: number; color?: string; strokeWidth?: number }>>)[exportName]
  if (!Cmp) return null
  return <Cmp size={size} color={color} strokeWidth={strokeWidth} />
}
