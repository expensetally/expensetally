'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'

export async function signIn(formData: FormData) {
  const supabase = await createServerSupabase()
  const { error } = await supabase.auth.signInWithPassword({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`)
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signUp(formData: FormData) {
  const supabase = await createServerSupabase()
  const { data, error } = await supabase.auth.signUp({
    email: String(formData.get('email')),
    password: String(formData.get('password')),
  })
  if (error) redirect(`/sign-in?error=${encodeURIComponent(error.message)}`)
  if (!data.session) {
    // Email confirmation pending — no session yet, so /dashboard would bounce back here.
    redirect(`/sign-in?error=${encodeURIComponent('Check your email to confirm your account, then sign in.')}`)
  }
  revalidatePath('/', 'layout')
  redirect('/dashboard')
}

export async function signOut() {
  const supabase = await createServerSupabase()
  await supabase.auth.signOut()
  redirect('/sign-in')
}
