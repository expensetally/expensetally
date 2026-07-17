import { signIn, signUp } from './actions'
import { Button } from '@/components/ui/button'
import { Icon } from '@/components/ui/icon'

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>
}) {
  const { error } = await searchParams
  return (
    <main className="min-h-screen flex items-center justify-center p-6 bg-page">
      <div className="w-full max-w-sm rounded-[var(--radius-card)] bg-white p-8 shadow-[var(--shadow-l1)]">
        {/* Wordmark: lime tile + "Expense Tally" */}
        <div className="flex items-center gap-3 mb-8">
          <div className="flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-[10px] bg-lime">
            <Icon name="wallet" size={21} className="text-black" />
          </div>
          <span className="text-[20px] font-semibold tracking-[-0.02em]">Expense Tally</span>
        </div>

        {/* Error alert */}
        {error && (
          <div
            role="alert"
            className="mb-6 rounded-[var(--radius-lg)] bg-alert/15 px-4 py-3 text-sm font-medium text-alert"
          >
            {error}
          </div>
        )}

        <form className="flex flex-col gap-4">
          {/* Email field */}
          <div>
            <label className="block text-sm font-medium text-black mb-2" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              className="w-full rounded-[var(--radius-md)] border border-border-input bg-white px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-lime focus:ring-offset-0"
            />
          </div>

          {/* Password field */}
          <div>
            <label className="block text-sm font-medium text-black mb-2" htmlFor="password">
              Password
            </label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={8}
              autoComplete="current-password"
              className="w-full rounded-[var(--radius-md)] border border-border-input bg-white px-4 py-3 text-sm outline-none transition-all focus:ring-2 focus:ring-lime focus:ring-offset-0"
            />
          </div>

          {/* Button group */}
          <div className="flex flex-col gap-3 mt-2">
            <Button
              variant="primary"
              formAction={signIn}
              className="w-full"
            >
              Sign in
            </Button>
            <Button
              variant="secondary"
              formAction={signUp}
              className="w-full"
            >
              Create account
            </Button>
          </div>
        </form>
      </div>
    </main>
  )
}
