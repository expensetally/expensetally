/**
 * /connections — Bank Connections screen.
 *
 * Lists the user's connected bank accounts (institution_name, status pill).
 * "Connect a bank" calls bank-link create_link_token then opens the hosted
 * link URL via expo-web-browser.
 *
 * IMPORTANT — interactive link click-through:
 * The native provider SDK requires a dev build and is unavailable here
 * (Expo Go). We open the hosted link URL via expo-web-browser. The
 * redirect + exchange(publicToken) step cannot be completed in this
 * environment — the seam is clean (startLink → openBrowserAsync → caller
 * handles redirect). Device-tested-later.
 *
 * Trust cues per design spec §2 / §14: bank credentials never touch our
 * servers; the connection is secured by your bank.
 */

import { useState, useEffect, useCallback } from 'react'
import {
  View,
  Text,
  Pressable,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native'
import * as WebBrowser from 'expo-web-browser'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import {
  fetchConnections,
  startLink,
  disconnect,
  type BankConnection,
} from '../lib/bank'

// ── Status pill ───────────────────────────────────────────────────────────────

function statusLabel(status: string): string {
  if (status === 'active') return 'Connected'
  if (status === 'error') return 'Needs attention'
  if (status === 'pending_removal') return 'Removing'
  if (status === 'removed') return 'Removed'
  return status
}

function statusBg(status: string): string {
  if (status === 'active') return theme.limeA15
  if (status === 'error') return theme.alertA10
  if (status === 'pending_removal') return theme.blackA08
  return theme.blackA08
}

function statusColor(status: string): string {
  if (status === 'active') return theme.ink
  if (status === 'error') return theme.errorDeep
  return theme.muted
}

// ── Connection row ────────────────────────────────────────────────────────────

interface ConnectionRowProps {
  connection: BankConnection
  onDisconnect: (id: string, name: string) => void
  disconnecting: boolean
}

function ConnectionRow({ connection, onDisconnect, disconnecting }: ConnectionRowProps) {
  const name = connection.institution_name ?? 'Bank account'
  const status = connection.status

  return (
    <View style={row.card}>
      {/* Institution initial avatar */}
      <View style={row.avatar} accessibilityElementsHidden>
        <Text style={row.avatarText}>{name.charAt(0).toUpperCase()}</Text>
      </View>

      <View style={row.info}>
        <Text style={row.name} numberOfLines={1}>{name}</Text>

        {/* Status pill */}
        <View
          style={[row.pill, { backgroundColor: statusBg(status) }]}
          accessibilityRole="text"
        >
          <Text style={[row.pillText, { color: statusColor(status) }]}>
            {statusLabel(status)}
          </Text>
        </View>
      </View>

      {/* Disconnect — only for active / error connections */}
      {(status === 'active' || status === 'error') && (
        <Pressable
          style={[row.disconnectBtn, disconnecting && row.disconnectBtnDisabled]}
          onPress={() => onDisconnect(connection.id, name)}
          disabled={disconnecting}
          accessibilityRole="button"
          accessibilityLabel={`Disconnect ${name}`}
        >
          {disconnecting ? (
            <ActivityIndicator size="small" color={theme.muted} />
          ) : (
            <Text style={row.disconnectText}>Disconnect</Text>
          )}
        </Pressable>
      )}
    </View>
  )
}

const row = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 16,
    gap: 14,
    marginBottom: 12,
    minHeight: 72,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 999,
    backgroundColor: theme.bg,
    borderWidth: 1,
    borderColor: theme.blackA08,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: {
    fontSize: 18,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },
  info: {
    flex: 1,
    gap: 6,
  },
  name: {
    fontSize: 15,
    fontFamily: theme.font.medium,
    color: theme.ink,
    lineHeight: 20,
  },
  pill: {
    alignSelf: 'flex-start',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 3,
  },
  pillText: {
    fontSize: 12,
    fontFamily: theme.font.medium,
  },
  disconnectBtn: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: theme.blackA14,
    minHeight: 36,
    minWidth: 48,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  disconnectBtnDisabled: {
    opacity: 0.5,
  },
  disconnectText: {
    fontSize: 13,
    fontFamily: theme.font.medium,
    color: theme.muted,
  },
})

// ── Main Screen ───────────────────────────────────────────────────────────────

export default function ConnectionsScreen() {
  const router = useRouter()
  const [connections, setConnections] = useState<BankConnection[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [linking, setLinking] = useState(false)
  const [linkError, setLinkError] = useState<string | null>(null)
  const [disconnectingId, setDisconnectingId] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoadError(null)
    try {
      const data = await fetchConnections()
      setConnections(data)
    } catch (err: unknown) {
      setLoadError(err instanceof Error ? err.message : 'Could not load connections.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // ── Connect a bank ──────────────────────────────────────────────────────────

  async function handleConnect() {
    setLinkError(null)
    setLinking(true)
    try {
      const { url } = await startLink()
      // Open the hosted link in an in-app browser. The provider will redirect
      // on completion — the exchange step is device-tested-later.
      await WebBrowser.openBrowserAsync(url, {
        presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
        toolbarColor: theme.bg,
      })
      // After the browser closes, reload connections to pick up any new one.
      await load()
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Could not start bank connection.'
      setLinkError(msg)
    } finally {
      setLinking(false)
    }
  }

  // ── Disconnect ──────────────────────────────────────────────────────────────

  function handleDisconnect(id: string, name: string) {
    Alert.alert(
      `Disconnect ${name}?`,
      'This will remove the connection. Your existing expenses will not be deleted.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Disconnect',
          style: 'destructive',
          onPress: async () => {
            setDisconnectingId(id)
            try {
              const result = await disconnect(id)
              if (result.ok) {
                // Optimistic: flip to pending_removal
                setConnections((prev) =>
                  prev.map((c) =>
                    c.id === id ? { ...c, status: 'pending_removal' } : c
                  )
                )
              } else {
                Alert.alert('Could not disconnect', result.message)
              }
            } catch {
              Alert.alert('Error', 'Could not disconnect. Please try again.')
            } finally {
              setDisconnectingId(null)
            }
          },
        },
      ]
    )
  }

  // ── Render ─────────────────────────────────────────────────────────────────

  return (
    <View style={styles.screen}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityRole="button"
          accessibilityLabel="Back"
        >
          <Text style={styles.backGlyph}>‹</Text>
        </Pressable>
        <Text style={styles.headerTitle}>Connected accounts</Text>
      </View>

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {/* Load error */}
        {loadError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{loadError}</Text>
          </View>
        )}

        {/* Link error */}
        {linkError && (
          <View style={styles.errorBanner} accessibilityRole="alert">
            <Text style={styles.errorBannerText}>{linkError}</Text>
          </View>
        )}

        {/* Loading */}
        {loading && (
          <View style={styles.loadingWrap}>
            <ActivityIndicator color={theme.muted} />
          </View>
        )}

        {/* Connection list */}
        {!loading && connections.length > 0 && (
          <View style={styles.listSection}>
            {connections.map((conn) => (
              <ConnectionRow
                key={conn.id}
                connection={conn}
                onDisconnect={handleDisconnect}
                disconnecting={disconnectingId === conn.id}
              />
            ))}
          </View>
        )}

        {/* Empty state */}
        {!loading && connections.length === 0 && !loadError && (
          <View style={styles.emptyState}>
            <Text style={styles.emptyTitle}>No accounts connected</Text>
            <Text style={styles.emptyBody}>
              Connect a bank to automatically import transactions and match them to your expenses.
            </Text>
          </View>
        )}

        {/* Connect button */}
        <Pressable
          style={[styles.connectBtn, linking && styles.connectBtnDisabled]}
          onPress={handleConnect}
          disabled={linking}
          accessibilityRole="button"
          accessibilityLabel="Connect a bank"
        >
          {linking ? (
            <ActivityIndicator color={theme.surface} />
          ) : (
            <Text style={styles.connectBtnText}>Connect a bank</Text>
          )}
        </Pressable>

        {/* Trust cues */}
        <View style={styles.trustCue}>
          <Text style={styles.trustCueText}>
            Your bank credentials are never shared with us. The connection is secured directly by your bank using industry-standard encryption.
          </Text>
        </View>

        <View style={{ height: 48 }} />
      </ScrollView>
    </View>
  )
}

// ── Styles ────────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 56,
    paddingBottom: 12,
    paddingHorizontal: 20,
    backgroundColor: theme.bg,
    gap: 12,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 999,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: theme.blackA08,
  },
  backGlyph: {
    fontSize: 24,
    color: theme.ink,
    lineHeight: 28,
    marginTop: -2,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: theme.font.semibold,
    color: theme.ink,
  },

  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 40 },

  errorBanner: {
    marginBottom: 12,
    padding: 12,
    backgroundColor: theme.alertA10,
    borderRadius: 12,
    borderLeftWidth: 3,
    borderLeftColor: theme.error,
  },
  errorBannerText: {
    fontSize: 14,
    color: theme.errorDeep,
    lineHeight: 20,
  },

  loadingWrap: {
    paddingVertical: 48,
    alignItems: 'center',
  },

  listSection: {
    marginBottom: 8,
  },

  emptyState: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 20,
    gap: 10,
    marginBottom: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontFamily: theme.font.semibold,
    color: theme.ink,
    textAlign: 'center',
  },
  emptyBody: {
    fontSize: 14,
    color: theme.muted,
    textAlign: 'center',
    lineHeight: 20,
  },

  connectBtn: {
    backgroundColor: theme.pill,
    borderRadius: theme.radius.pill,
    paddingVertical: 18,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 56,
    marginBottom: 20,
  },
  connectBtnDisabled: { opacity: 0.6 },
  connectBtnText: {
    color: theme.surface,
    fontSize: 16,
    fontFamily: theme.font.medium,
  },

  trustCue: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 8,
  },
  trustCueText: {
    fontSize: 13,
    color: theme.muted,
    lineHeight: 18,
    textAlign: 'center',
  },
})
