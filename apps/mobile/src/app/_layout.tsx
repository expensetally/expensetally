import { useEffect, useState } from 'react'
import { Stack, useRouter, useSegments } from 'expo-router'
import type { Session } from '@supabase/supabase-js'
import {
  useFonts,
  Urbanist_100Thin,
  Urbanist_400Regular,
  Urbanist_500Medium,
  Urbanist_600SemiBold,
  Urbanist_700Bold,
} from '@expo-google-fonts/urbanist'
import {
  JetBrainsMono_400Regular,
  JetBrainsMono_500Medium,
} from '@expo-google-fonts/jetbrains-mono'
import { supabase } from '../lib/supabase'
import { theme } from '../lib/theme'

export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Urbanist_100Thin,
    Urbanist_400Regular,
    Urbanist_500Medium,
    Urbanist_600SemiBold,
    Urbanist_700Bold,
    JetBrainsMono_400Regular,
    JetBrainsMono_500Medium,
  })
  const [session, setSession] = useState<Session | null>(null)
  const [ready, setReady] = useState(false)
  const segments = useSegments()
  const router = useRouter()

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session)
      setReady(true)
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => setSession(session))
    return () => subscription.unsubscribe()
  }, [])

  useEffect(() => {
    if (!ready || !fontsLoaded) return
    const seg0 = segments[0] as string | undefined
    // `design-system` is a dev/reference-only route — never public in production builds.
    const isPublic = seg0 === 'sign-in' || (__DEV__ && seg0 === 'design-system')
    if (!session && !isPublic) router.replace('/sign-in')
    if (session && seg0 === 'sign-in') router.replace('/')
  }, [ready, fontsLoaded, session, segments, router])

  // Do not flash a system-font frame — wait for fonts + auth before rendering UI.
  if (!fontsLoaded || !ready) return null

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.bg } }}
    />
  )
}
