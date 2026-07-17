/**
 * HeaderBar — Top navigation bar for tab screens.
 *
 * Shows an optional greeting or title on the left, and the signed-in user's
 * Avatar on the right. Tapping the Avatar navigates to /settings.
 *
 * User derivation (mirrors the web shell pattern):
 *   name  → user_metadata?.full_name, falling back to the email local-part
 *   initial → first character of the derived name, uppercased
 *
 * Props:
 *   greeting  — e.g. "Hello Sarah! 👋"  (takes priority over title)
 *   title     — plain screen title, shown when no greeting provided
 *   user      — { name: string; initial: string } (pass from session)
 *   onAvatarPress — optional override; default navigates to /settings
 */

import { View, Text, Pressable, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import { Avatar } from './ui/avatar'

interface HeaderBarUser {
  name: string
  initial: string
}

interface HeaderBarProps {
  greeting?: string
  title?: string
  user: HeaderBarUser
  onAvatarPress?: () => void
}

export function HeaderBar({ greeting, title, user, onAvatarPress }: HeaderBarProps) {
  const router = useRouter()

  const handleAvatarPress = onAvatarPress ?? (() => router.push('/settings'))

  const label = greeting ?? title ?? ''

  return (
    <View style={styles.bar}>
      {label ? (
        <Text style={styles.label} numberOfLines={1} accessibilityRole="header">
          {label}
        </Text>
      ) : (
        <View style={styles.spacer} />
      )}

      <Pressable
        onPress={handleAvatarPress}
        accessibilityRole="button"
        accessibilityLabel={`${user.name} — open settings`}
        hitSlop={8}
      >
        <Avatar tone="lime" size={40}>
          {user.initial}
        </Avatar>
      </Pressable>
    </View>
  )
}

/**
 * deriveHeaderUser — Extract name and initial from a Supabase user object.
 *
 * Usage in a screen:
 *   const { data: { user } } = await supabase.auth.getUser()
 *   const headerUser = deriveHeaderUser(user)
 */
export function deriveHeaderUser(
  user: { email?: string | null; user_metadata?: Record<string, unknown> | null } | null
): HeaderBarUser {
  const fullName =
    typeof user?.user_metadata?.full_name === 'string'
      ? user.user_metadata.full_name.trim()
      : null

  const emailLocalPart = user?.email?.split('@')[0] ?? ''

  const name = fullName || emailLocalPart || 'You'
  const initial = name.charAt(0).toUpperCase()

  return { name, initial }
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 56,
    paddingBottom: 12,
    backgroundColor: theme.bg,
  },
  label: {
    flex: 1,
    fontSize: 22,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    marginRight: 12,
  },
  spacer: {
    flex: 1,
  },
})
