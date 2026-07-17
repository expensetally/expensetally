# Web Design System — Phase 2a (App-Shell, Primitives, Charts, Reference Route) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax.

**Goal:** Build the web design-system foundation UI — the sidebar app-shell, the reusable primitive component library, the hand-rolled SVG charts, and a `/design-system` reference route — reproducing `Expense Tally Design System/Expense Tally Web Design System.dc.html` 1:1 on the tokens from sub-project 1.

**Architecture:** Components live in `apps/web/src/components/{ui,charts}/`, in-place, following existing component conventions. Tokens are consumed as Tailwind utilities (the `@theme` color set is extended so every ramp color has a utility) plus `@expense-tally/tokens` imports for chart geometry. Icons switch from the mockup's CDN `lucide` script to `lucide-react`. Charts are hand-rolled SVG, no charting dependency.

**Tech Stack:** Next 16.2.10 (App Router, `proxy.ts` middleware — do NOT rename), React 19.2.4, Tailwind v4 (`@theme` in CSS, no config file), `lucide-react`, TypeScript strict.

**Spec:** `docs/superpowers/specs/2026-07-16-design-system-web-design.md`
**Design source (authoritative pixel reference, in repo):** `Expense Tally Design System/Expense Tally Web Design System.dc.html` (referred to below as `WEB.dc.html`) and `Expense Tally Design System/Expense Tally Design System.dc.html` (`MOBILE.dc.html`, for shared component anatomy).

## Global Constraints

- **NO COMMITS.** Project runs no-commit mode on `master` (standing user directive). Implementers leave work in the working tree; never `git commit`, never branch. The `git add` lines in tasks are staged-only reminders for when the user later authorizes — do NOT run them.
- **Token-derived, no drift.** Every color/spacing/radius must come from a token (Tailwind utility from the extended `@theme`, or an `@expense-tally/tokens` import for chart math). Do NOT hardcode hex literals in components. Exact values live in `WEB.dc.html`; the token names carry them.
- **1:1 fidelity.** Reproduce the source anatomy exactly — sizes, radii, spacing, colors, icon names, stroke. When a task says "reproduce lines X–Y of WEB.dc.html", open that file and match it; the token mapping table (Task 1) tells you which token each literal hex maps to.
- **Copy is literal (decision D-W1).** Reproduce mockup copy verbatim ("Ask Sundae AI", section labels, etc.) EXCEPT the live app-shell user chip, which shows the real signed-in user (decision D-W3, option A). Static/reference surfaces keep "Robert Fox / robert@tally.co".
- **Next 16 is non-standard.** Per `apps/web/AGENTS.md`, read the relevant guide under `apps/web/node_modules/next/dist/docs/` before using an unfamiliar Next API. Keep `proxy.ts` (do not rename to middleware.ts).
- **Icons:** use `lucide-react` via the `Icon` wrapper (Task 1). Never re-introduce the CDN `<script>` from the `.dc.html`.
- **Verification:** `pnpm --filter web typecheck` and `pnpm --filter web build` must pass at each task; component logic has unit tests; visual fidelity is checked at `/design-system` (Task 7).

---

## File Structure

**Created:**
- `apps/web/src/components/ui/icon.tsx` — Lucide wrapper
- `apps/web/src/components/ui/button.tsx`
- `apps/web/src/components/ui/badge.tsx`
- `apps/web/src/components/ui/avatar.tsx`
- `apps/web/src/components/ui/search-input.tsx`
- `apps/web/src/components/ui/select-field.tsx`
- `apps/web/src/components/ui/amount-field.tsx`
- `apps/web/src/components/ui/segmented-tabs.tsx`
- `apps/web/src/components/ui/data-table.tsx`
- `apps/web/src/components/ui/index.ts` — barrel
- `apps/web/src/components/charts/area-chart.tsx`
- `apps/web/src/components/charts/category-bars.tsx`
- `apps/web/src/components/charts/budget-gauge.tsx`
- `apps/web/src/components/charts/gauge-geometry.ts` — ported `renderVals`
- `apps/web/src/components/charts/gauge-geometry.test.ts`
- `apps/web/src/components/topbar.tsx`
- `apps/web/src/components/nav-config.ts` — shared nav item list
- `apps/web/src/app/design-system/page.tsx` — reference gallery
- (test files as noted per task)

**Modified:**
- `packages/tokens/src/css.ts` — extend `@theme` with the full color ramp + radii (Task 1)
- `packages/tokens/src/tokens.test.ts` — pin the new `@theme` entries
- `apps/web/src/app/tokens.generated.css` — regenerated (via `gen:tokens`)
- `apps/web/package.json` — add `lucide-react`
- `apps/web/src/components/sidebar.tsx` — rebuild to the new shell
- `apps/web/src/components/nav-item.tsx` — new nav-item anatomy (icon + active pill)
- `apps/web/src/app/(app)/layout.tsx` — wire Topbar + pass real user to Sidebar

---

## Task 1: Extend token→Tailwind theme + `lucide-react` + `Icon` wrapper

**Files:**
- Modify: `packages/tokens/src/css.ts` (extend `buildThemeCss`)
- Modify: `packages/tokens/src/tokens.test.ts` (pin new entries)
- Modify: `apps/web/package.json` (add `lucide-react`)
- Create: `apps/web/src/components/ui/icon.tsx`
- Regenerate: `apps/web/src/app/tokens.generated.css` via `pnpm --filter web gen:tokens`

**Interfaces:**
- Produces: Tailwind utilities for the full ramp — `bg-border`, `border-border-card`, `border-border-input`, `bg-divider`, `bg-divider-row`, `text-label`, `text-nav-idle`, `text-body-secondary`, `text-dark-card-muted`, `text-olive`, plus the existing `lime/powder-blue/black/charcoal/cream/page/positive/alert/muted/muted-text`. And `rounded-{sm,md,lg,xl,xxl,card,xxxl}` radii.
- Produces: `<Icon name={LucideName} size?={number} className?={string} strokeWidth?={number} />` (default strokeWidth 1.8 from `icons.defaultStroke`).

- [ ] **Step 1: Extend `buildThemeCss()` in `packages/tokens/src/css.ts`**

Add these lines inside the `@theme { … }` array (after the existing color lines, before the radius/shadow lines). Use the `colors`/`radius` already imported:

```ts
    `  --color-body-secondary: ${colors.bodySecondary};`,
    `  --color-label: ${colors.label};`,
    `  --color-nav-idle: ${colors.navIdle};`,
    `  --color-dark-card-muted: ${colors.darkCardMuted};`,
    `  --color-border: ${colors.border};`,
    `  --color-border-card: ${colors.borderCard};`,
    `  --color-border-input: ${colors.borderInput};`,
    `  --color-divider: ${colors.divider};`,
    `  --color-divider-row: ${colors.dividerRow};`,
    `  --color-olive: ${colors.olive};`,
    `  --radius-sm: ${radius.sm}px;`,
    `  --radius-md: ${radius.md}px;`,
    `  --radius-lg: ${radius.lg}px;`,
    `  --radius-xl: ${radius.xl}px;`,
    `  --radius-xxl: ${radius.xxl}px;`,
    `  --radius-card: ${radius.card}px;`,
    `  --radius-xxxl: ${radius.xxxl}px;`,
```

- [ ] **Step 2: Add pinning assertions in `packages/tokens/src/tokens.test.ts`**

Add to the "generated CSS" test block:

```ts
    expect(css).toContain('--color-border: #ECECE4;')
    expect(css).toContain('--color-label: #A0A098;')
    expect(css).toContain('--color-nav-idle: #4A4A42;')
    expect(css).toContain('--radius-card: 26px;')
```

- [ ] **Step 3: Run the tokens test**

Run: `pnpm --filter @expense-tally/tokens test`
Expected: PASS (existing 5 tests + the new assertions).

- [ ] **Step 4: Add `lucide-react` and regenerate CSS**

Edit `apps/web/package.json`: add `"lucide-react": "^0.469.0"` to `dependencies`. Then:
Run: `pnpm install`
Run: `pnpm --filter web gen:tokens`
Expected: install completes; `tokens.generated.css` now contains `--color-border: #ECECE4;` and `--radius-card: 26px;`.

- [ ] **Step 5: Create the `Icon` wrapper**

Create `apps/web/src/components/ui/icon.tsx`:

```tsx
import { icons as lucideIcons } from 'lucide-react'
import { icons as iconTokens } from '@expense-tally/tokens'

// Lucide-react exports PascalCase names; the tokens/design use kebab-case.
// Map kebab -> PascalCase (e.g. 'arrow-up-right' -> 'ArrowUpRight').
function toPascal(name: string): string {
  return name.split('-').map((p) => p.charAt(0).toUpperCase() + p.slice(1)).join('')
}

export type IconName = (typeof iconTokens.names)[number]

interface IconProps {
  name: IconName
  size?: number
  strokeWidth?: number
  className?: string
}

export function Icon({ name, size = iconTokens.sizes.control, strokeWidth = iconTokens.defaultStroke, className }: IconProps) {
  const Cmp = (lucideIcons as Record<string, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>>)[toPascal(name)]
  if (!Cmp) return null
  return <Cmp size={size} strokeWidth={strokeWidth} className={className} />
}
```

- [ ] **Step 6: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass. (Icon is unused so far; that's fine — Task 2 consumes it.)

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add packages/tokens apps/web/package.json apps/web/src/app/tokens.generated.css apps/web/src/components/ui/icon.tsx pnpm-lock.yaml
```

---

## Task 2: Core primitives — Button, Badge, Avatar

**Files:**
- Create: `apps/web/src/components/ui/button.tsx`, `badge.tsx`, `avatar.tsx`
- Create: `apps/web/src/components/ui/button.test.tsx` (variant class output)
- Reference anatomy: `WEB.dc.html` buttons lines 210–218; badges lines 242–251. `MOBILE.dc.html` avatars lines 302–307.

**Interfaces:**
- Consumes: `Icon` (Task 1)
- Produces:
  - `<Button variant="primary"|"secondary"|"accent" icon?={IconName} type?={...} onClick?/disabled?/className?>label</Button>` — pill h48, 15/600. primary bg `charcoal` white; secondary white 1px `border-input` ink; accent `lime` ink.
  - `<Badge variant="positive"|"alert"|"black"|"tooltip"|"percent" >text</Badge>` — pill, 13–14/600. positive `bg-positive` white; alert `bg-alert` white; black `bg-black` white; tooltip white + shadow-l2 ink; percent `bg-black` white.
  - `<Avatar tone="lime"|"powder"|"black" size?={number}>initials</Avatar>` — circle, 600 weight; lime/powder ink text, black white text.

- [ ] **Step 1: Write the Button variant test**

Create `apps/web/src/components/ui/button.test.tsx`:

```tsx
import { render, screen } from '@testing-library/react'
import { describe, it, expect } from 'vitest'
import { Button } from './button'

describe('Button', () => {
  it('renders the label', () => {
    render(<Button variant="primary">Add Expense</Button>)
    expect(screen.getByRole('button', { name: 'Add Expense' })).toBeDefined()
  })
  it('applies the primary charcoal background class', () => {
    render(<Button variant="primary">X</Button>)
    expect(screen.getByRole('button').className).toContain('bg-charcoal')
  })
  it('applies the accent lime background class', () => {
    render(<Button variant="accent">X</Button>)
    expect(screen.getByRole('button').className).toContain('bg-lime')
  })
})
```

> This task introduces the web app's first component tests. If `vitest` + `@testing-library/react` + `jsdom` are not yet dev-deps of `apps/web`, add them (`vitest`, `@testing-library/react`, `@testing-library/jest-dom`, `jsdom`) and a minimal `apps/web/vitest.config.ts` with `environment: 'jsdom'`, mirroring the `packages/core` vitest setup. Run `pnpm install`.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter web test` (or `pnpm --filter web exec vitest run src/components/ui/button.test.tsx`)
Expected: FAIL — `button.tsx` does not exist yet.

- [ ] **Step 3: Implement Button, Badge, Avatar**

Create `apps/web/src/components/ui/button.tsx` reproducing `WEB.dc.html:210–218`. Complete code:

```tsx
import { Icon, type IconName } from './icon'

type ButtonVariant = 'primary' | 'secondary' | 'accent'

const VARIANT: Record<ButtonVariant, string> = {
  primary: 'bg-charcoal text-white',
  secondary: 'bg-white border border-border-input text-black',
  accent: 'bg-lime text-black',
}

interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant
  icon?: IconName
}

export function Button({ variant = 'primary', icon, children, className = '', ...rest }: ButtonProps) {
  return (
    <button
      className={`inline-flex items-center justify-center gap-2 rounded-pill px-[26px] h-12 text-[15px] font-semibold cursor-pointer disabled:opacity-50 ${VARIANT[variant]} ${className}`}
      {...rest}
    >
      {icon && <Icon name={icon} size={17} />}
      {children}
    </button>
  )
}
```

Create `apps/web/src/components/ui/badge.tsx` reproducing `WEB.dc.html:242–251`:

```tsx
type BadgeVariant = 'positive' | 'alert' | 'black' | 'tooltip' | 'percent'

const VARIANT: Record<BadgeVariant, string> = {
  positive: 'bg-positive text-white',
  alert: 'bg-alert text-white',
  black: 'bg-black text-white',
  percent: 'bg-black text-white',
  tooltip: 'bg-white text-black shadow-l2',
}

export function Badge({ variant = 'black', children, className = '' }: {
  variant?: BadgeVariant
  children: React.ReactNode
  className?: string
}) {
  return (
    <span className={`inline-flex items-center rounded-pill px-[14px] py-[7px] text-[13px] font-semibold ${VARIANT[variant]} ${className}`}>
      {children}
    </span>
  )
}
```

Create `apps/web/src/components/ui/avatar.tsx` reproducing `MOBILE.dc.html:302–307`:

```tsx
type AvatarTone = 'lime' | 'powder' | 'black'

const TONE: Record<AvatarTone, string> = {
  lime: 'bg-lime text-black',
  powder: 'bg-powder-blue text-black',
  black: 'bg-black text-white',
}

export function Avatar({ tone = 'lime', size = 40, children, className = '' }: {
  tone?: AvatarTone
  size?: number
  children: React.ReactNode
  className?: string
}) {
  return (
    <span
      className={`inline-flex items-center justify-center rounded-full font-semibold ${TONE[tone]} ${className}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.36) }}
    >
      {children}
    </span>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter web test`
Expected: PASS — 3/3.

- [ ] **Step 5: Create the ui barrel**

Create `apps/web/src/components/ui/index.ts`:

```ts
export { Icon, type IconName } from './icon'
export { Button } from './button'
export { Badge } from './badge'
export { Avatar } from './avatar'
```

- [ ] **Step 6: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass.

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add apps/web/src/components/ui apps/web/vitest.config.ts apps/web/package.json pnpm-lock.yaml
```

---

## Task 3: Form primitives — SearchInput, SelectField, AmountField, SegmentedTabs

**Files:**
- Create: `apps/web/src/components/ui/search-input.tsx`, `select-field.tsx`, `amount-field.tsx`, `segmented-tabs.tsx`
- Create: `apps/web/src/components/ui/segmented-tabs.test.tsx`
- Modify: `apps/web/src/components/ui/index.ts` (export the four)
- Reference anatomy: `WEB.dc.html` inputs lines 234–236, segmented tabs lines 222–227; `MOBILE.dc.html` forms lines 386–414, segmented lines 252–272.

**Interfaces:**
- Consumes: `Icon`
- Produces:
  - `<SearchInput value onChange placeholder? className? />` — white, 1px `border`, pill, search icon + text (`WEB.dc.html:234` / `MOBILE.dc.html:404`).
  - `<SelectField value placeholder onClick? />` — cream, `rounded-md`, chevron-down (`WEB.dc.html:235`).
  - `<AmountField value focused? />` — white, focus 1.5px black border, lime caret block (`WEB.dc.html:236`).
  - `<SegmentedTabs options={{value,label}[]} value onChange />` — controlled; track bg (cream or white+border per `variant`), active = `bg-charcoal text-white` pill, idle `text-nav-idle`. (`WEB.dc.html:222–227`.)

- [ ] **Step 1: Write the SegmentedTabs test (the only logic-bearing form primitive)**

Create `apps/web/src/components/ui/segmented-tabs.test.tsx`:

```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { SegmentedTabs } from './segmented-tabs'

const OPTS = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
]

describe('SegmentedTabs', () => {
  it('marks the active option with aria-selected and the charcoal pill', () => {
    render(<SegmentedTabs options={OPTS} value="weekly" onChange={() => {}} />)
    const active = screen.getByRole('tab', { name: 'Weekly' })
    expect(active.getAttribute('aria-selected')).toBe('true')
    expect(active.className).toContain('bg-charcoal')
  })
  it('calls onChange with the clicked value', () => {
    const onChange = vi.fn()
    render(<SegmentedTabs options={OPTS} value="weekly" onChange={onChange} />)
    fireEvent.click(screen.getByRole('tab', { name: 'Monthly' }))
    expect(onChange).toHaveBeenCalledWith('monthly')
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter web test src/components/ui/segmented-tabs.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 3: Implement the four form primitives**

Create `apps/web/src/components/ui/segmented-tabs.tsx` (complete — this carries the controlled logic):

```tsx
'use client'

interface Option { value: string; label: string }

export function SegmentedTabs({ options, value, onChange, variant = 'cream', className = '' }: {
  options: Option[]
  value: string
  onChange: (value: string) => void
  variant?: 'cream' | 'white'
  className?: string
}) {
  const track = variant === 'cream' ? 'bg-cream' : 'bg-white border border-border'
  return (
    <div role="tablist" className={`inline-flex gap-2 rounded-pill p-1.5 ${track} ${className}`}>
      {options.map((o) => {
        const active = o.value === value
        return (
          <button
            key={o.value}
            role="tab"
            aria-selected={active}
            onClick={() => onChange(o.value)}
            className={`rounded-pill px-5 py-2.5 text-[14px] cursor-pointer ${active ? 'bg-charcoal text-white font-semibold' : 'text-nav-idle font-medium'}`}
          >
            {o.label}
          </button>
        )
      })}
    </div>
  )
}
```

Create `apps/web/src/components/ui/search-input.tsx` (`WEB.dc.html:234`):

```tsx
import { Icon } from './icon'

export function SearchInput({ value, onChange, placeholder = 'Search transactions', className = '' }: {
  value?: string
  onChange?: (v: string) => void
  placeholder?: string
  className?: string
}) {
  return (
    <div className={`flex items-center gap-2.5 rounded-pill bg-white border border-border px-4 py-3.5 ${className}`}>
      <Icon name="search" size={18} className="text-muted" />
      <input
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-[14px] text-black placeholder:text-muted outline-none"
      />
    </div>
  )
}
```

Create `apps/web/src/components/ui/select-field.tsx` (`WEB.dc.html:235`):

```tsx
import { Icon } from './icon'

export function SelectField({ value, placeholder = 'Select category', onClick, className = '' }: {
  value?: string
  placeholder?: string
  onClick?: () => void
  className?: string
}) {
  return (
    <button type="button" onClick={onClick} className={`flex w-full items-center justify-between rounded-md bg-cream px-4 py-3.5 text-left ${className}`}>
      <span className={`text-[14px] ${value ? 'text-black font-semibold' : 'text-muted'}`}>{value ?? placeholder}</span>
      <Icon name="chevron-down" size={18} className="text-black" />
    </button>
  )
}
```

Create `apps/web/src/components/ui/amount-field.tsx` (`WEB.dc.html:236`):

```tsx
export function AmountField({ value, focused = true, className = '' }: {
  value: string
  focused?: boolean
  className?: string
}) {
  return (
    <div className={`flex items-center justify-between rounded-md bg-white px-4 py-3.5 ${focused ? 'border-[1.5px] border-black' : 'border border-border-input'} ${className}`}>
      <span className="text-[14px] font-semibold text-black">{value}</span>
      <span className="h-[18px] w-2 bg-lime" />
    </div>
  )
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter web test src/components/ui/segmented-tabs.test.tsx`
Expected: PASS — 2/2.

- [ ] **Step 5: Export from the barrel**

Add to `apps/web/src/components/ui/index.ts`:

```ts
export { SearchInput } from './search-input'
export { SelectField } from './select-field'
export { AmountField } from './amount-field'
export { SegmentedTabs } from './segmented-tabs'
```

- [ ] **Step 6: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass.

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add apps/web/src/components/ui
```

---

## Task 4: DataTable

**Files:**
- Create: `apps/web/src/components/ui/data-table.tsx`
- Create: `apps/web/src/components/ui/data-table.test.tsx`
- Modify: `apps/web/src/components/ui/index.ts`
- Reference anatomy: `WEB.dc.html` data table lines 256–262 (header bg cream, row h52, 1px `divider` rows, lime 18px checkbox with black check on select, columns `40px 2fr 1fr 1fr 1fr`). Recent-transactions variant (merchant icon tile) lines 149–152.

**Interfaces:**
- Consumes: `Icon`
- Produces:
  ```ts
  interface Column<T> { key: string; header: string; align?: 'left' | 'right'; render: (row: T) => React.ReactNode }
  interface DataTableProps<T> {
    columns: Column<T>[]
    rows: T[]
    rowKey: (row: T) => string
    selectable?: boolean
    selectedKeys?: Set<string>
    onToggleSelect?: (key: string) => void
  }
  function DataTable<T>(props: DataTableProps<T>): JSX.Element
  ```
  Header row bg `cream`, 12/600 `label` letter-spacing. Body rows h52, 1px `divider` top border, `align:'right'` right-justifies. When `selectable`, a 40px leading column renders an 18px checkbox: selected = `bg-lime border-lime` with a black `check` icon; idle = 1.5px `checkbox-idle` border; clicking calls `onToggleSelect(rowKey)`.

- [ ] **Step 1: Write the selection test**

Create `apps/web/src/components/ui/data-table.test.tsx`:

```tsx
import { render, screen, fireEvent } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import { DataTable } from './data-table'

interface Row { id: string; merchant: string }
const rows: Row[] = [{ id: 'a', merchant: 'Whole Foods' }, { id: 'b', merchant: 'Netflix' }]
const columns = [{ key: 'merchant', header: 'MERCHANT', render: (r: Row) => r.merchant }]

describe('DataTable', () => {
  it('renders headers and rows', () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} />)
    expect(screen.getByText('MERCHANT')).toBeDefined()
    expect(screen.getByText('Whole Foods')).toBeDefined()
  })
  it('toggles selection when a checkbox is clicked', () => {
    const onToggle = vi.fn()
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selectedKeys={new Set()} onToggleSelect={onToggle} />)
    fireEvent.click(screen.getAllByRole('checkbox')[0])
    expect(onToggle).toHaveBeenCalledWith('a')
  })
  it('marks a selected row checkbox as checked', () => {
    render(<DataTable columns={columns} rows={rows} rowKey={(r) => r.id} selectable selectedKeys={new Set(['a'])} onToggleSelect={() => {}} />)
    expect((screen.getAllByRole('checkbox')[0] as HTMLElement).getAttribute('aria-checked')).toBe('true')
  })
})
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter web test src/components/ui/data-table.test.tsx`
Expected: FAIL — component missing.

- [ ] **Step 3: Implement DataTable**

Create `apps/web/src/components/ui/data-table.tsx`. Reproduce the `WEB.dc.html:256–262` grid anatomy (grid columns `40px 2fr 1fr 1fr 1fr` when selectable, else drop the 40px). Complete code:

```tsx
import { Icon } from './icon'

interface Column<T> {
  key: string
  header: string
  align?: 'left' | 'right'
  render: (row: T) => React.ReactNode
}

interface DataTableProps<T> {
  columns: Column<T>[]
  rows: T[]
  rowKey: (row: T) => string
  selectable?: boolean
  selectedKeys?: Set<string>
  onToggleSelect?: (key: string) => void
}

export function DataTable<T>({ columns, rows, rowKey, selectable = false, selectedKeys, onToggleSelect }: DataTableProps<T>) {
  const gridCols = `${selectable ? '40px ' : ''}2fr ${columns.slice(1).map(() => '1fr').join(' ')}`
  return (
    <div className="overflow-hidden rounded-lg border border-border">
      <div className="grid items-center bg-cream px-5 py-3 text-[12px] font-semibold tracking-[0.04em] text-muted" style={{ gridTemplateColumns: gridCols }}>
        {selectable && <span />}
        {columns.map((c) => (
          <span key={c.key} className={c.align === 'right' ? 'text-right' : ''}>{c.header}</span>
        ))}
      </div>
      {rows.map((row) => {
        const key = rowKey(row)
        const selected = selectedKeys?.has(key) ?? false
        return (
          <div key={key} className="grid items-center border-t border-divider px-5" style={{ gridTemplateColumns: gridCols, minHeight: 52 }}>
            {selectable && (
              <button
                role="checkbox"
                aria-checked={selected}
                onClick={() => onToggleSelect?.(key)}
                className={`flex h-[18px] w-[18px] items-center justify-center rounded-[5px] ${selected ? 'bg-lime border-[1.5px] border-lime' : 'border-[1.5px] border-checkbox-idle'}`}
              >
                {selected && <Icon name="check" size={12} strokeWidth={3} className="text-black" />}
              </button>
            )}
            {columns.map((c) => (
              <span key={c.key} className={`text-[14px] ${c.align === 'right' ? 'text-right' : ''}`}>{c.render(row)}</span>
            ))}
          </div>
        )
      })}
    </div>
  )
}
```

> Note: `border-checkbox-idle` requires a token utility. If `checkbox-idle` is not in the extended `@theme`, add `--color-checkbox-idle: ${colors.checkboxIdle};` to `buildThemeCss` (Task 1 area), regenerate, and pin it — do this as part of this task and note it in your report.

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm --filter web test src/components/ui/data-table.test.tsx`
Expected: PASS — 3/3.

- [ ] **Step 5: Export + typecheck + build**

Add `export { DataTable } from './data-table'` to the barrel. Run `pnpm --filter web typecheck && pnpm --filter web build`. Expected: pass.

- [ ] **Step 6: Stage (do NOT commit)**

```bash
git add apps/web/src/components/ui packages/tokens apps/web/src/app/tokens.generated.css
```

---

## Task 5: Charts — gauge geometry, AreaChart, CategoryBars, BudgetGauge

**Files:**
- Create: `apps/web/src/components/charts/gauge-geometry.ts`, `gauge-geometry.test.ts`
- Create: `apps/web/src/components/charts/area-chart.tsx`, `category-bars.tsx`, `budget-gauge.tsx`
- Reference anatomy: `WEB.dc.html` area chart lines 125–144, budget gauge lines 159–177 + geometry script lines 273–293; top categories lines 180–187. `MOBILE.dc.html` gauge script lines 654–675 (identical geometry; also uses `pieAccent`).

**Interfaces:**
- Produces:
  - `computeGaugeVals(opts?: { gap?: number; cx?: number; cy?: number; r?: number; fractions?: [number, number, number] }): GaugeVals` — ports the `.dc.html` `renderVals` (three semicircle wedges + label anchor points + pill rect). Returns `{ w1, w2, w3, lx1, ly1, lx2, ly2, prx, pry, ptx, pty }` (SVG path strings + coordinates).
  - `<BudgetGauge accent?={string} legend={{label,swatch}[]} labels={{w1,w2,pill}} />` — lime/`pieAccent` wedge, white wedge, vertical-hatch estimate wedge, positive pill (`WEB.dc.html:159–177`).
  - `<AreaChart value title series={{ upper: number[]; lower: number[] }} focusLabel weekdays? />` — lime card, dark-hatch band between two smoothed lines, dot markers, focus line + tooltip pill (`WEB.dc.html:125–144`).
  - `<CategoryBars items={{label, pct}[]} variant?={'powder'|'plain'} />` — labeled horizontal progress bars (`WEB.dc.html:180–187`).

- [ ] **Step 1: Write the geometry test**

Create `apps/web/src/components/charts/gauge-geometry.test.ts`:

```ts
import { describe, it, expect } from 'vitest'
import { computeGaugeVals } from './gauge-geometry'

describe('computeGaugeVals', () => {
  it('returns three wedge paths and pill coordinates', () => {
    const v = computeGaugeVals()
    expect(v.w1.startsWith('M130,140')).toBe(true) // wedge starts at center (cx,cy defaults 130,140)
    expect(v.w2).toContain('A118 118') // arc radius R=118
    expect(typeof v.ptx).toBe('string')
  })
  it('honors a custom gap without producing NaN', () => {
    const v = computeGaugeVals({ gap: 4 })
    expect(v.w1.includes('NaN')).toBe(false)
    expect(v.w3.includes('NaN')).toBe(false)
  })
})
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm --filter web test src/components/charts/gauge-geometry.test.ts`
Expected: FAIL — module missing.

- [ ] **Step 3: Implement the geometry helper (port of `WEB.dc.html:273–293`)**

Create `apps/web/src/components/charts/gauge-geometry.ts`:

```ts
export interface GaugeVals {
  w1: string; w2: string; w3: string
  lx1: string; ly1: string; lx2: string; ly2: string
  prx: string; pry: string; ptx: string; pty: string
}

export function computeGaugeVals(opts: { gap?: number; cx?: number; cy?: number; r?: number; fractions?: [number, number, number] } = {}): GaugeVals {
  const gap = opts.gap ?? 2
  const cx = opts.cx ?? 130
  const cy = opts.cy ?? 140
  const R = opts.r ?? 118
  const [f1, f2, f3] = opts.fractions ?? [0.45, 0.25, 0.3]
  const pt = (deg: number): [string, string] => {
    const r = (deg * Math.PI) / 180
    return [(cx + R * Math.cos(r)).toFixed(1), (cy - R * Math.sin(r)).toFixed(1)]
  }
  const avail = 180 - 2 * gap
  const s1 = 180, e1 = s1 - f1 * avail
  const s2 = e1 - gap, e2 = s2 - f2 * avail
  const s3 = e2 - gap, e3 = s3 - f3 * avail
  const wedge = (a: number, b: number): string => {
    const [x1, y1] = pt(a); const [x2, y2] = pt(b)
    return `M${cx},${cy} L${x1},${y1} A${R} ${R} 0 0 1 ${x2},${y2} Z`
  }
  const at = (deg: number, r: number): [number, number] => {
    const rad = (deg * Math.PI) / 180
    return [cx + r * Math.cos(rad), cy - r * Math.sin(rad)]
  }
  const [l1x, l1y] = at((s1 + e1) / 2, 68)
  const [l2x, l2y] = at((s2 + e2) / 2, 66)
  const [pcx, pcy] = at((s3 + e3) / 2, 70)
  return {
    w1: wedge(s1, e1), w2: wedge(s2, e2), w3: wedge(s3, e3),
    lx1: l1x.toFixed(1), ly1: (l1y + 6).toFixed(1),
    lx2: l2x.toFixed(1), ly2: (l2y + 6).toFixed(1),
    prx: (pcx - 23).toFixed(1), pry: (pcy - 13).toFixed(1),
    ptx: pcx.toFixed(1), pty: (pcy + 5).toFixed(1),
  }
}
```

- [ ] **Step 4: Run to verify it passes**

Run: `pnpm --filter web test src/components/charts/gauge-geometry.test.ts`
Expected: PASS — 2/2.

- [ ] **Step 5: Implement the three chart components**

Create `budget-gauge.tsx`, `area-chart.tsx`, `category-bars.tsx`. Reproduce the exact SVG anatomy from the referenced `WEB.dc.html` lines, using tokens for every color (lime, black, `hatch` patterns via `<pattern>` defs as in `WEB.dc.html:42–46`) and `computeGaugeVals()` for the gauge. Each is a presentational component driven by its props (no hardcoded sample data — the sample values are passed by the caller / the reference route). Provide the `<defs>` hatch patterns inline per chart (ids scoped, e.g. `areaHatchDark`).
  - `BudgetGauge`: consume `computeGaugeVals()`; render `w1` filled `accent` (default lime), `w2` white, `w3` vertical-hatch; the labels and the positive pill from the returned coords; legend rows below.
  - `AreaChart`: lime card; two smoothed `path` lines with the dark-hatch band fill between them; dot markers; a vertical focus line + white tooltip pill; weekday axis. Accept the two polylines as `series.upper`/`series.lower` (arrays of y-values the component maps to the viewBox) — for 2a, the reference route passes the mockup's exact sample arrays so it renders identically to `WEB.dc.html`.
  - `CategoryBars`: map `items` to labeled bars (`label` + `pct%`), bar track `bg-black/8`, fill `bg-black`, in a `powder-blue` card when `variant='powder'`.

Guard against empty/one-point series (no NaN in path math) per the spec's edge-case rule.

- [ ] **Step 6: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass.

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add apps/web/src/components/charts
```

---

## Task 6: App shell — Sidebar rebuild, Topbar, layout wiring

**Files:**
- Create: `apps/web/src/components/nav-config.ts`, `apps/web/src/components/topbar.tsx`
- Modify: `apps/web/src/components/sidebar.tsx`, `apps/web/src/components/nav-item.tsx`, `apps/web/src/app/(app)/layout.tsx`
- Reference anatomy: `WEB.dc.html` sidebar lines 54–78, topbar lines 83–89.

**Interfaces:**
- Consumes: `Icon`, `Avatar`, `SearchInput`, `Button`, `Badge`
- Produces:
  - `NAV_ITEMS` in `nav-config.ts`: `{ label, href, icon }[]` = Dashboard(`layout-dashboard`,`/dashboard`), Expenses(`receipt`,`/expenses`), Budget & Goals(`target`,`/budgets`), Reports(`chart-pie`,`/reports`), Cards(`credit-card`,`/cards`), AI Assistant(`bot`,`/ai`); plus `SETTINGS_ITEM` = Settings(`settings`,`/settings`).
  - `<Sidebar user={{ name: string; email: string; initial: string }} />` — 264px white shell per `WEB.dc.html:54–78`; wordmark, MENU eyebrow, nav (NavItem), bottom Settings + **real user chip** (D-W3: `user` prop, not "Robert Fox").
  - `<Topbar title subtitle? />` — client component; page title + subtitle, spacer, `SearchInput` (260px), notification bell (46px circle + lime dot), `Button variant="primary" icon="plus"`Add Expense.
  - `NavItem` updated to render a leading `Icon` + label, active = black `#1A1A1A` pill (`bg-black`), idle `text-nav-idle`.

- [ ] **Step 1: Create `nav-config.ts`**

```ts
import type { IconName } from './ui/icon'

export interface NavItemDef { label: string; href: string; icon: IconName }

export const NAV_ITEMS: NavItemDef[] = [
  { label: 'Dashboard', href: '/dashboard', icon: 'layout-dashboard' },
  { label: 'Expenses', href: '/expenses', icon: 'receipt' },
  { label: 'Budget & Goals', href: '/budgets', icon: 'target' },
  { label: 'Reports', href: '/reports', icon: 'chart-pie' },
  { label: 'Cards', href: '/cards', icon: 'credit-card' },
  { label: 'AI Assistant', href: '/ai', icon: 'bot' },
]

export const SETTINGS_ITEM: NavItemDef = { label: 'Settings', href: '/settings', icon: 'settings' }
```

- [ ] **Step 2: Rebuild `nav-item.tsx`** to the new anatomy (`WEB.dc.html:62–63`): leading `Icon` (19px) + label; active = `bg-black text-white rounded-[14px] px-3.5 py-3 font-semibold`; idle = `text-nav-idle font-medium hover:bg-cream`. Keep the `usePathname` active detection and `aria-current`. Accept `{ href, label, icon }`.

- [ ] **Step 3: Rebuild `sidebar.tsx`** to `WEB.dc.html:54–78`: 264px, `bg-white border-r border-border`, wordmark (lime 38px wallet tile via `Icon name="wallet"` + "Expense Tally" 20/700), `MENU` eyebrow (`text-label`), `NAV_ITEMS.map(NavItem)`, then `mt-auto` group with `SETTINGS_ITEM` NavItem + the user chip: cream `rounded-2xl` card, `Avatar tone="lime"`{user.initial}, name (14/600) + email (12 `text-muted`, ellipsized), `Icon name="chevron-right"`. Keep the existing sign-out affordance (wire it into the chip or keep the existing `signOut` form — your call, but preserve sign-out). Sidebar takes a `user` prop.

- [ ] **Step 4: Create `topbar.tsx`** (`'use client'`) per `WEB.dc.html:83–89`: title/subtitle, spacer, `SearchInput` (w-[260px], non-functional placeholder for 2a), notification bell button (46px `rounded-full bg-white border border-border` + `Icon name="bell"` + absolute lime 8px dot with white ring), `Button variant="primary" icon="plus"`Add Expense`. Search/notification click handlers are no-ops in 2a (wired in 2c).

- [ ] **Step 5: Wire `(app)/layout.tsx`** to pass the real user to `Sidebar` and render `Topbar`. Derive `user` from the already-fetched `getUser()` result: `name` from `user.user_metadata?.full_name` or email local-part, `email` from `user.email`, `initial` = first letter uppercased. Keep the existing auth guard. Render `<Topbar>` above `{children}` (title can default; individual pages may later set it — for 2a a static "Dashboard" default is fine, or omit title wiring and let pages render their own Topbar).

  > Decision to make explicit in your report: whether Topbar is rendered by the layout (one place, static title) or by each page (per-page title). For 2a, render it in the layout with a neutral default; 2b pages can override. Pick one and state it.

- [ ] **Step 6: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass; the existing `(app)` routes still render with the new shell.

- [ ] **Step 7: Stage (do NOT commit)**

```bash
git add apps/web/src/components apps/web/src/app/(app)/layout.tsx
```

---

## Task 7: `/design-system` reference route

**Files:**
- Create: `apps/web/src/app/design-system/page.tsx` (+ a `layout.tsx` if a standalone chrome is needed)
- Reference: the entire `WEB.dc.html` (cover + app-shell preview + Web Components section lines 203–263) and the shared foundations from `MOBILE.dc.html`.

**Interfaces:**
- Consumes: every `ui/*` and `charts/*` component + the shell.

- [ ] **Step 1: Build the gallery page**

Create `apps/web/src/app/design-system/page.tsx` — a scrollable gallery that renders, using the real components (not re-transcribed HTML): a cover header; a swatch grid of the token colors; the button row (all `Button` variants + icon), `SegmentedTabs`, the three inputs, the `Badge` set, `Avatar` set; the `DataTable` with the sample rows from `WEB.dc.html:258–260` (with a selected first row); and the charts (`AreaChart`, `BudgetGauge`, `CategoryBars`) fed the mockup's sample values so they render identically to `WEB.dc.html`. Group with the `— WEB COMPONENTS` eyebrow labels from the source. This page uses literal sample copy (it is a reference surface, per D-W1/D-W3).

  > Auth: place under the same auth expectation as the app. Simplest: put it at `app/design-system/` (outside `(app)`) with its own minimal check, OR inside `(app)`. Pick the one that builds cleanly with the existing `proxy.ts`; state which in your report.

- [ ] **Step 2: Typecheck + build**

Run: `pnpm --filter web typecheck && pnpm --filter web build`
Expected: both pass; `/design-system` is a route.

- [ ] **Step 3: Visual fidelity check**

Open the built `/design-system` (or `next dev`) and compare each group against `WEB.dc.html`. Note any deviation in your report (spacing, color, radius). This is the fidelity gate for Phase 2a.

- [ ] **Step 4: Stage (do NOT commit)**

```bash
git add apps/web/src/app/design-system
```

---

## Self-Review

**Spec coverage:**
- Primitives (Button/SegmentedTabs/inputs/Badge/Avatar/Icon/DataTable) → Tasks 1–4 ✓
- Charts (AreaChart/BudgetGauge+geometry/CategoryBars) → Task 5 ✓
- App shell (sidebar w/ real-user chip D-W3, topbar, nav incl. new items) → Task 6 ✓
- `/design-system` reference route → Task 7 ✓
- Token-derived (no hardcoded hex): extended `@theme` ramp → Task 1 ✓
- lucide-react (not CDN) → Task 1 ✓
- Literal copy except live chip (D-W1/D-W3) → Tasks 6 & 7 ✓

**Placeholder scan:** Visual components reference the exact `WEB.dc.html` source lines + a complete typed API + token mapping rather than re-transcribing inline-style HTML — the source file is the authoritative pixel target and lives in the repo. Logic-bearing code (Icon, SegmentedTabs, DataTable, gauge geometry, all primitives' full JSX) is given complete. No TBD/TODO.

**Type consistency:** `IconName` (Task 1) is used by `Button.icon`, `nav-config`, `NavItem`. `computeGaugeVals`/`GaugeVals` names match across geometry + test + BudgetGauge. `DataTable` `Column`/`DataTableProps` generic names consistent. Barrel (`ui/index.ts`) grows across Tasks 2–4 without renames.

**Two decisions surfaced for the implementer to state in their report (not left ambiguous — a default is given, they confirm which they used):** Topbar in layout vs per-page (Task 6 Step 5); `/design-system` auth placement (Task 7 Step 1).
