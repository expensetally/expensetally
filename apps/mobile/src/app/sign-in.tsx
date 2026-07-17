import { useState } from 'react'
import { View, Text, TextInput, ActivityIndicator, StyleSheet, KeyboardAvoidingView, Platform, ScrollView } from 'react-native'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'
import { Button } from '../components/ui/button'
import { Icon } from '../components/ui/icon'

export default function SignIn() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function run(mode: 'in' | 'up') {
    setBusy(true)
    setError(null)
    const fn =
      mode === 'in'
        ? supabase.auth.signInWithPassword({ email, password })
        : supabase.auth.signUp({ email, password })
    const { data, error } = await fn
    if (error) {
      setError(error.message)
    } else if (mode === 'up' && !data.session) {
      setError('Check your email to confirm your account, then sign in.')
    }
    setBusy(false)
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.card}>
          {/* Wordmark: lime tile + "Expense Tally" */}
          <View style={styles.wordmark}>
            <View style={styles.logoTile}>
              <Icon name="wallet" size={20} color={theme.ink} />
            </View>
            <Text style={styles.wordmarkText}>Expense Tally</Text>
          </View>

          {/* Error / confirmation alert */}
          {error && (
            <View style={styles.errorBanner} accessibilityRole="alert">
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Email field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Email</Text>
            <TextInput
              style={styles.input}
              placeholder="you@example.com"
              placeholderTextColor={theme.muted}
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
              accessibilityLabel="Email"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {/* Password field */}
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="••••••••"
              placeholderTextColor={theme.muted}
              secureTextEntry
              autoComplete="current-password"
              accessibilityLabel="Password"
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Button group */}
          <View style={styles.buttonGroup}>
            {busy ? (
              <View style={styles.busyRow}>
                <ActivityIndicator color={theme.ink} />
              </View>
            ) : (
              <>
                <Button
                  variant="primary"
                  onPress={() => run('in')}
                  disabled={busy}
                  accessibilityLabel="Sign in"
                >
                  Sign in
                </Button>
                <Button
                  variant="secondary"
                  onPress={() => run('up')}
                  disabled={busy}
                  accessibilityLabel="Create account"
                >
                  Create account
                </Button>
              </>
            )}
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  )
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: theme.bg,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    backgroundColor: theme.surface,
    borderRadius: theme.radius.card,
    padding: 28,
  },
  wordmark: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginBottom: 28,
  },
  logoTile: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: theme.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
  wordmarkText: {
    fontFamily: theme.font.semibold,
    fontSize: 20,
    color: theme.ink,
    letterSpacing: -0.4,
  },
  errorBanner: {
    backgroundColor: theme.alertA10,
    borderRadius: theme.radius.md,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 16,
  },
  errorText: {
    fontFamily: theme.font.medium,
    fontSize: 14,
    color: theme.error,
  },
  fieldGroup: {
    gap: 8,
    marginBottom: 16,
  },
  fieldLabel: {
    fontFamily: theme.font.medium,
    fontSize: 14,
    color: theme.ink,
  },
  input: {
    backgroundColor: theme.cream,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.borderInput,
    paddingHorizontal: 16,
    paddingVertical: 14,
    color: theme.ink,
    fontFamily: theme.font.regular,
    fontSize: 15,
    minHeight: 48,
  },
  buttonGroup: {
    marginTop: 8,
    gap: 12,
  },
  busyRow: {
    height: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
})
