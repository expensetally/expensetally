import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { createServerSupabase } from '@/lib/supabase/server'
import { INBOUND_MAIL_DOMAIN } from '@expense-tally/core'
import type { Category, BankConnection, UserProfile } from '@expense-tally/core'
import { CopyButton } from '@/components/copy-button'
import { Badge, Button } from '@/components/ui'

// ---------------------------------------------------------------------------
// Server actions — categories
// ---------------------------------------------------------------------------

async function addCategory(formData: FormData) {
  'use server'
  const name = (formData.get('name') ?? '').toString().trim()
  if (!name) return

  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const catsInsert = supabase.from('categories') as any
  await catsInsert.insert({ name, user_id: user.id })
  revalidatePath('/settings')
}

async function renameCategory(formData: FormData) {
  'use server'
  const id = (formData.get('id') ?? '').toString()
  const name = (formData.get('name') ?? '').toString().trim()
  if (!id || !name) return

  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const catsTable = supabase.from('categories') as any
  await catsTable
    .update({ name, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id)

  revalidatePath('/settings')
}

async function archiveCategory(formData: FormData) {
  'use server'
  const id = (formData.get('id') ?? '').toString()
  if (!id) return

  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const catsTable2 = supabase.from('categories') as any
  await catsTable2
    .update({ archived_at: new Date().toISOString(), updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id)

  revalidatePath('/settings')
}

async function unarchiveCategory(formData: FormData) {
  'use server'
  const id = (formData.get('id') ?? '').toString()
  if (!id) return

  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const catsTable3 = supabase.from('categories') as any
  await catsTable3
    .update({ archived_at: null, updated_at: new Date().toISOString() })
    .eq('id', id)
    .eq('user_id', user.id)

  revalidatePath('/settings')
}

// ---------------------------------------------------------------------------
// Page
// ---------------------------------------------------------------------------

export default async function SettingsPage() {
  const supabase = await createServerSupabase()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) redirect('/sign-in')

  // Fetch profile
  const { data: profileData } = await supabase
    .from('users')
    .select('email, plan, inbound_alias')
    .eq('id', user.id)
    .single()

  const profile = profileData as Pick<UserProfile, 'email' | 'plan' | 'inbound_alias'> | null

  // Fetch categories
  const { data: categoriesData } = await supabase
    .from('categories')
    .select('id, name, archived_at')
    .order('name', { ascending: true })

  const categories = (categoriesData ?? []) as Pick<Category, 'id' | 'name' | 'archived_at'>[]
  const activeCategories = categories.filter((c) => !c.archived_at)
  const archivedCategories = categories.filter((c) => c.archived_at)

  // Fetch bank connections
  const { data: connectionsData } = await supabase
    .from('bank_connections')
    .select('id, institution_name, status, last_synced_at')
    .order('created_at', { ascending: false })

  const connections = (connectionsData ?? []) as Pick<
    BankConnection,
    'id' | 'institution_name' | 'status' | 'last_synced_at'
  >[]

  const forwardingAddress = profile?.inbound_alias
    ? `${profile.inbound_alias}@${INBOUND_MAIL_DOMAIN}`
    : null

  return (
    <div className="flex flex-col gap-8 max-w-2xl">
      <h1 className="text-2xl font-semibold text-black">Settings</h1>

      {/* ------------------------------------------------------------------ */}
      {/* Profile section                                                     */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="section-profile">
        <h2 id="section-profile" className="mb-4 text-xs font-semibold text-muted-text uppercase tracking-widest">
          Profile
        </h2>
        <div className="rounded-card bg-white shadow-l1 divide-y divide-divider">
          <SettingRow label="Email">
            <span className="text-sm text-black">{profile?.email ?? user.email ?? '—'}</span>
          </SettingRow>
          <SettingRow label="Plan">
            <Badge variant="black" className="capitalize">
              {profile?.plan ?? 'free'}
            </Badge>
          </SettingRow>
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Forwarding address                                                  */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="section-forwarding">
        <h2 id="section-forwarding" className="mb-1 text-xs font-semibold text-muted-text uppercase tracking-widest">
          Receipt forwarding
        </h2>
        <p className="mb-4 text-sm text-muted-text">
          Forward receipt emails to this address and they will be captured automatically.
        </p>
        <div className="rounded-card bg-white shadow-l1 px-5 py-4">
          {forwardingAddress ? (
            <div className="flex items-center gap-3">
              <code className="flex-1 rounded-lg bg-cream border border-border-input px-4 py-2.5 text-sm font-mono text-black break-all">
                {forwardingAddress}
              </code>
              <CopyButton text={forwardingAddress} />
            </div>
          ) : (
            <p className="text-sm text-muted-text">No forwarding address set up yet.</p>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Categories                                                          */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="section-categories">
        <h2 id="section-categories" className="mb-4 text-xs font-semibold text-muted-text uppercase tracking-widest">
          Categories
        </h2>
        <div className="rounded-card bg-white shadow-l1 overflow-hidden">
          {/* Active categories */}
          {activeCategories.length > 0 ? (
            <ul aria-label="Active categories" className="divide-y divide-divider">
              {activeCategories.map((cat) => (
                <li key={cat.id} className="flex items-center gap-3 px-5 py-3">
                  <form action={renameCategory} className="flex-1 flex items-center gap-2">
                    <input type="hidden" name="id" value={cat.id} />
                    <input
                      type="text"
                      name="name"
                      defaultValue={cat.name}
                      aria-label={`Rename category ${cat.name}`}
                      className="flex-1 rounded-md bg-cream border border-border-input px-3 py-1.5 text-sm text-black placeholder:text-muted outline-none focus:ring-2 focus:ring-lime"
                    />
                    <Button
                      type="submit"
                      variant="secondary"
                      aria-label={`Save new name for ${cat.name}`}
                      className="h-9 px-4 text-sm"
                    >
                      Rename
                    </Button>
                  </form>
                  <form action={archiveCategory}>
                    <input type="hidden" name="id" value={cat.id} />
                    <Button
                      type="submit"
                      variant="secondary"
                      aria-label={`Archive category ${cat.name}`}
                      className="h-9 px-4 text-sm text-muted-text"
                    >
                      Archive
                    </Button>
                  </form>
                </li>
              ))}
            </ul>
          ) : (
            <p className="px-5 py-4 text-sm text-muted-text">No categories yet.</p>
          )}

          {/* Add category */}
          <div className="border-t border-divider px-5 py-4">
            <form action={addCategory} className="flex items-center gap-2">
              <input
                type="text"
                name="name"
                placeholder="New category name…"
                aria-label="New category name"
                required
                className="flex-1 rounded-md bg-cream border border-border-input px-4 py-2 text-sm text-black placeholder:text-muted outline-none focus:ring-2 focus:ring-lime"
              />
              <Button type="submit" variant="primary">
                Add
              </Button>
            </form>
          </div>

          {/* Archived categories */}
          {archivedCategories.length > 0 && (
            <div className="border-t border-divider px-5 py-4">
              <p className="mb-3 text-xs font-semibold text-muted-text uppercase tracking-widest">
                Archived
              </p>
              <ul aria-label="Archived categories" className="flex flex-col gap-2">
                {archivedCategories.map((cat) => (
                  <li key={cat.id} className="flex items-center justify-between">
                    <span className="text-sm text-muted-text line-through">{cat.name}</span>
                    <form action={unarchiveCategory}>
                      <input type="hidden" name="id" value={cat.id} />
                      <Button
                        type="submit"
                        variant="secondary"
                        aria-label={`Unarchive category ${cat.name}`}
                        className="h-8 px-3 text-xs"
                      >
                        Restore
                      </Button>
                    </form>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </section>

      {/* ------------------------------------------------------------------ */}
      {/* Integrations                                                        */}
      {/* ------------------------------------------------------------------ */}
      <section aria-labelledby="section-integrations">
        <h2 id="section-integrations" className="mb-4 text-xs font-semibold text-muted-text uppercase tracking-widest">
          Integrations
        </h2>
        <div className="rounded-card bg-white shadow-l1 divide-y divide-divider">
          {/* QuickBooks stub */}
          <div className="flex items-center justify-between px-5 py-4">
            <div>
              <p className="text-sm font-semibold text-black">QuickBooks Online</p>
              <p className="text-xs text-muted-text">Sync expenses automatically</p>
            </div>
            <div className="flex items-center gap-3">
              <Badge variant="tooltip">Coming soon</Badge>
              <Button
                type="button"
                variant="secondary"
                disabled
                aria-disabled="true"
                aria-label="Connect QuickBooks Online (coming soon)"
                className="h-9 px-4 text-sm"
              >
                Connect
              </Button>
            </div>
          </div>

          {/* Bank connections */}
          <div className="px-5 py-4">
            <p className="mb-3 text-sm font-semibold text-black">Bank connections</p>
            {connections.length === 0 ? (
              <p className="text-sm text-muted-text">No bank accounts connected yet.</p>
            ) : (
              <ul aria-label="Bank connections" className="flex flex-col gap-2">
                {connections.map((conn) => (
                  <li
                    key={conn.id}
                    className="flex items-center justify-between rounded-lg bg-cream border border-border-input px-4 py-3"
                  >
                    <span className="text-sm text-black">
                      {conn.institution_name ?? 'Unknown institution'}
                    </span>
                    <Badge variant={conn.status === 'active' ? 'positive' : 'black'}>
                      {conn.status}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </section>
    </div>
  )
}

// ---------------------------------------------------------------------------
// Layout helpers
// ---------------------------------------------------------------------------

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 px-5 py-4">
      <dt className="w-24 shrink-0 text-sm text-muted-text">{label}</dt>
      <dd className="flex-1">{children}</dd>
    </div>
  )
}
