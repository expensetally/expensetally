/**
 * +not-found.tsx — Branded 404 fallback screen (Phase 3c).
 *
 * Catches any unmatched route. Shows a branded icon + message + "Go home" button.
 * Token-only styling. No fontWeight anywhere — weight encoded in fontFamily.
 */

import { View, Text, StyleSheet } from 'react-native'
import { useRouter } from 'expo-router'
import { theme } from '../lib/theme'
import { Icon } from '../components/ui/icon'
import { Button } from '../components/ui/button'

export default function NotFoundScreen() {
  const router = useRouter()

  return (
    <View style={styles.screen}>
      {/* Branded icon tile */}
      <View style={styles.iconTile}>
        <Icon name="wallet" size={36} color={theme.ink} strokeWidth={1.5} />
      </View>

      <Text style={styles.title}>Page not found</Text>
      <Text style={styles.subtitle}>
        This route doesn't exist in Expense Tally.
      </Text>

      <View style={styles.buttonWrap}>
        <Button
          variant="primary"
          onPress={() => router.replace('/')}
          fullWidth={false}
        >
          Go home
        </Button>
      </View>
    </View>
  )
}

// ---------------------------------------------------------------------------
// Styles — token-only, no raw hex / rgba, no fontWeight
// ---------------------------------------------------------------------------

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  iconTile: {
    width: 80,
    height: 80,
    borderRadius: 24,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 28,
  },
  title: {
    fontFamily: theme.font.semibold,
    fontSize: 22,
    color: theme.ink,
    marginBottom: 10,
    textAlign: 'center',
  },
  subtitle: {
    fontFamily: theme.font.regular,
    fontSize: 15,
    color: theme.muted,
    textAlign: 'center',
    marginBottom: 32,
    lineHeight: 22,
  },
  buttonWrap: {
    width: 200,
  },
})
