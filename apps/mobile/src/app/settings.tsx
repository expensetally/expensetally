import { useEffect, useState } from 'react'
import { View, Text, Pressable, ScrollView, StyleSheet } from 'react-native'
import * as Clipboard from 'expo-clipboard'
import { useRouter } from 'expo-router'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'
import type { UserProfile } from '@expense-tally/core'
import { INBOUND_MAIL_DOMAIN } from '@expense-tally/core'
import { Avatar } from '../components/ui/avatar'
import { Button } from '../components/ui/button'
import { Icon } from '../components/ui/icon'

export default function Settings() {
  const router = useRouter()
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    supabase
      .from('users')
      .select('*')
      .single()
      .then(({ data, error }) => {
        if (error) setLoadError('Could not load your profile. Pull to retry later.')
        else setProfile(data)
      })
  }, [])

  const forwardingAddress = profile?.inbound_alias
    ? `${profile.inbound_alias}@${INBOUND_MAIL_DOMAIN}`
    : null

  async function handleCopy() {
    if (!forwardingAddress) return
    await Clipboard.setStringAsync(forwardingAddress)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  // Derive initials from profile email or name for Avatar
  const displayName = (profile as any)?.full_name ?? (profile as any)?.name ?? null
  const displayEmail = (profile as any)?.email ?? null
  const initials = displayName
    ? displayName
        .split(' ')
        .slice(0, 2)
        .map((w: string) => w[0]?.toUpperCase() ?? '')
        .join('')
    : displayEmail
      ? displayEmail[0].toUpperCase()
      : '?'

  return (
    <View style={styles.screen}>
      {/* Back affordance — Settings is reached via HeaderBar avatar, not the nav */}
      <Pressable
        style={styles.backButton}
        onPress={() => router.back()}
        accessibilityRole="button"
        accessibilityLabel="Go back"
      >
        <Icon name="chevron-left" size={20} color={theme.ink} />
        <Text style={styles.backLabel}>Back</Text>
      </Pressable>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Profile header */}
        <View style={styles.profileHeader}>
          <Avatar tone="lime" size={64}>
            {initials}
          </Avatar>
          <View style={styles.profileText}>
            {displayName ? (
              <Text style={styles.profileName}>{displayName}</Text>
            ) : null}
            {displayEmail ? (
              <Text style={styles.profileEmail}>{displayEmail}</Text>
            ) : null}
            {!displayName && !displayEmail && (
              <Text style={styles.profileEmail}>Loading…</Text>
            )}
          </View>
        </View>

        {/* Load error */}
        {loadError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorText}>{loadError}</Text>
          </View>
        )}

        {/* Plan / alias info card */}
        <View style={styles.card}>
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Plan</Text>
            <Text style={styles.infoValue}>{profile?.plan ?? '…'}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>Alias</Text>
            <Text style={styles.infoValue} numberOfLines={1}>
              {profile?.inbound_alias ?? '…'}
            </Text>
          </View>
        </View>

        {/* Forwarding address card */}
        <View style={styles.card}>
          <View style={styles.forwardHeader}>
            <View style={styles.forwardIconCircle}>
              <Icon name="receipt" size={18} color={theme.ink} />
            </View>
            <Text style={styles.forwardTitle}>Forward your receipts</Text>
          </View>
          <Text style={styles.forwardExplainer}>
            Forward any receipt email here and it{'\''}ll show up in your expenses automatically.
          </Text>
          <Text
            style={styles.forwardAddress}
            selectable
            numberOfLines={1}
            ellipsizeMode="middle"
          >
            {forwardingAddress ?? '…@' + INBOUND_MAIL_DOMAIN}
          </Text>
          <Button
            variant={copied ? 'accent' : 'primary'}
            onPress={handleCopy}
            disabled={!forwardingAddress}
            accessibilityLabel={copied ? 'Address copied' : 'Copy forwarding address'}
          >
            {copied ? 'Copied!' : 'Copy address'}
          </Button>
        </View>

        {/* Nav rows card */}
        <View style={styles.card}>
          <Pressable
            style={styles.navRow}
            onPress={() => router.push('/connections')}
            accessibilityRole="button"
            accessibilityLabel="Connected accounts"
          >
            <View style={styles.navRowLeft}>
              <View style={styles.navIconCircle}>
                <Icon name="landmark" size={16} color={theme.ink} />
              </View>
              <Text style={styles.navRowText}>Connected accounts</Text>
            </View>
            <Icon name="chevron-right" size={18} color={theme.muted} />
          </Pressable>
          <View style={styles.divider} />
          <Pressable
            style={styles.navRow}
            onPress={() => router.push('/matches')}
            accessibilityRole="button"
            accessibilityLabel="Review matches"
          >
            <View style={styles.navRowLeft}>
              <View style={styles.navIconCircle}>
                <Icon name="layers" size={16} color={theme.ink} />
              </View>
              <Text style={styles.navRowText}>Review matches</Text>
            </View>
            <Icon name="chevron-right" size={18} color={theme.muted} />
          </Pressable>
        </View>

        {/* Sign-out */}
        <Button
          variant="secondary"
          onPress={() => supabase.auth.signOut()}
          accessibilityLabel="Sign out"
        >
          Sign out
        </Button>
      </ScrollView>

      {/* BottomNav removed: Settings is a focused screen reached via HeaderBar avatar */}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  backButton: {
    position: 'absolute',
    top: 56,
    left: 20,
    zIndex: 10,
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 44,
    paddingRight: 12,
    gap: 4,
  },
  backLabel: {
    fontSize: 17,
    color: theme.ink,
    fontFamily: theme.font.regular,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingTop: 112,
    paddingBottom: 48,
    gap: 12,
  },
  profileHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    marginBottom: 8,
  },
  profileText: {
    flex: 1,
    gap: 2,
  },
  profileName: {
    fontFamily: theme.font.semibold,
    fontSize: 20,
    color: theme.ink,
  },
  profileEmail: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.muted,
  },
  errorBanner: {
    backgroundColor: theme.alertA10,
    borderRadius: theme.radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  errorText: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.error,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    paddingVertical: 4,
    overflow: 'hidden',
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 14,
  },
  infoLabel: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.muted,
  },
  infoValue: {
    fontFamily: theme.font.medium,
    fontSize: 14,
    color: theme.ink,
    flex: 1,
    textAlign: 'right',
    marginLeft: 12,
  },
  divider: {
    height: 1,
    backgroundColor: theme.dividerRow,
    marginHorizontal: 20,
  },
  forwardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingTop: 20,
    paddingBottom: 8,
  },
  forwardIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: theme.blackA08,
    alignItems: 'center',
    justifyContent: 'center',
  },
  forwardTitle: {
    fontFamily: theme.font.semibold,
    fontSize: 16,
    color: theme.ink,
  },
  forwardExplainer: {
    fontFamily: theme.font.regular,
    fontSize: 14,
    color: theme.muted,
    lineHeight: 20,
    paddingHorizontal: 20,
    marginBottom: 12,
  },
  forwardAddress: {
    fontFamily: theme.font.mono,
    fontSize: 13,
    color: theme.ink,
    backgroundColor: theme.bg,
    borderRadius: theme.radius.md,
    paddingHorizontal: 12,
    paddingVertical: 10,
    marginHorizontal: 20,
    marginBottom: 12,
  },
  navRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
    minHeight: 56,
  },
  navRowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  navIconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: theme.blackA06,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navRowText: {
    fontFamily: theme.font.medium,
    fontSize: 15,
    color: theme.ink,
  },
})
