import { redirect } from 'next/navigation'
import { createServerSupabase } from '@/lib/supabase/server'
import { Sidebar } from '@/components/sidebar'
import { Topbar } from '@/components/topbar'

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode
}) {
  // Belt-and-suspenders auth guard (middleware also redirects, but we
  // re-verify with getUser() here so a spoofed session cookie is rejected
  // before any child page runs).
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // Derive display fields from the session user (D-W3)
  const email = user.email ?? ''
  const fullName: string =
    (user.user_metadata?.full_name as string | undefined) ??
    email.split('@')[0] ??
    'User'
  const initial = fullName.charAt(0).toUpperCase()

  const sidebarUser = { name: fullName, email, initial }

  return (
    <div className="flex h-screen overflow-hidden bg-cream">
      <Sidebar user={sidebarUser} />
      <div className="flex flex-1 min-w-0 flex-col overflow-hidden">
        <Topbar />
        <main className="flex-1 overflow-y-auto">{children}</main>
      </div>
    </div>
  )
}
