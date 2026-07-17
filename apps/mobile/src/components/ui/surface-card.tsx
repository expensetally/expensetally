import { View, Text, StyleSheet } from 'react-native'
import { theme } from '../../lib/theme'
import { Icon } from './icon'
import type { IconName } from './icon'
import { AmountText } from './amount-text'

// Source: MOBILE.dc.html lines 329–342 — SURFACE CARDS (3-column grid)
// Three tones: lime (#E7FE55), powder (#C5E9F0), dark (#1A1A1A ink).
// 24-radius, pad 22v/24h, min-height 130, column flex with space-between.
// Icon: 44px circle; dark card uses limeA15 bg + lime icon; others use
//   blackA08/blackA06 bg + ink icon.
// Labels: subtitle (13/600, muted) above title (15/600); dark card white text.

export type SurfaceTone = 'lime' | 'powder' | 'dark'

interface SurfaceCardProps {
  tone?: SurfaceTone
  icon: IconName
  title: string
  subtitle: string
}

export function SurfaceCard({ tone = 'lime', icon, title, subtitle }: SurfaceCardProps) {
  const cardBg = tone === 'lime' ? theme.accent : tone === 'powder' ? theme.powderBlue : theme.ink

  // Icon circle background (source lines 331/335/339)
  const iconCircleBg =
    tone === 'dark'
      ? theme.limeA15 // rgba(231,254,85,0.15) — lime glow on ink (line 339)
      : tone === 'lime'
      ? theme.blackA08 // rgba(0,0,0,0.08) (line 331)
      : theme.blackA06 // rgba(0,0,0,0.06) (line 335)

  const iconColor = tone === 'dark' ? theme.accent : theme.ink // lime icon on dark (line 339); ink on lime/powder

  // Text colours: dark card white; others ink with muted subtitle
  const titleColor = tone === 'dark' ? theme.surface : theme.ink
  // Subtitle opacity: dark uses darkCardMuted (#9A9A92 ≈ 0.7 on ink), others mutedDecorative
  // Source: lime opacity .7 (line 332), powder opacity .6 (line 336), dark explicit #8A8A82 (line 340)
  // Source: lime subtitle inherits black text (opacity .7), powder black text (opacity .6),
  // dark uses explicit #8A8A82 (mutedDecorative) at opacity 1.
  const subtitleColor =
    tone === 'dark' ? theme.mutedDecorative : theme.ink

  // Subtitle opacity per source (lime: .7, powder: .6, dark: explicit color = treat as 1)
  const subtitleOpacity = tone === 'lime' ? 0.7 : tone === 'powder' ? 0.6 : 1

  return (
    <View style={[styles.card, { backgroundColor: cardBg }]}>
      {/* 44px icon circle (source lines 331/335/339) */}
      <View style={[styles.iconCircle, { backgroundColor: iconCircleBg }]}>
        <Icon name={icon} size={20} color={iconColor} />
      </View>

      {/* Bottom labels: subtitle then title (source lines 332/336/340) */}
      <View>
        <AmountText style={[styles.cardSubtitle, { color: subtitleColor, opacity: subtitleOpacity }]}>
          {subtitle}
        </AmountText>
        <AmountText style={[styles.cardTitle, { color: titleColor }]}>{title}</AmountText>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  // 24-radius, pad 22v/24h, min-height 130, column with space-between (source lines 330/334/338)
  card: {
    borderRadius: theme.radius.xxl, // 24
    paddingVertical: 22,
    paddingHorizontal: 24,
    minHeight: 130,
    flexDirection: 'column',
    justifyContent: 'space-between',
  },
  // 44px circle, centered (source lines 331/335/339)
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // subtitle: 13px/600 (source lines 332/336/340 — font-weight 600, opacity applied inline)
  cardSubtitle: {
    fontFamily: theme.font.semibold,
    fontSize: 13,
  },
  // title: 15px/600 (source lines 332/336/340)
  cardTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 15,
  },
})
