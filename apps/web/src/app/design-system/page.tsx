import { colors } from '@expense-tally/tokens'
import {
  Icon,
  Button,
  Badge,
  Avatar,
} from '@/components/ui'
import {
  AreaChart,
  BudgetGauge,
  CategoryBars,
} from '@/components/charts'
import type { AreaChartSeries } from '@/components/charts'
import type { CategoryBarItem } from '@/components/charts'
import { TabsDemo } from './tabs-demo'
import { InputsDemo } from './inputs-demo'
import { TableDemo } from './table-demo'

// ─── Sample data from WEB.dc.html ───────────────────────────────────────────

// AreaChart: upper/lower series matching WEB.dc.html SVG data points (7 x-steps, y coords in viewBox 900×170)
// From dc.html: upper series cy values at x 15,150,300,450,600,750,885 → 130,106,98,84,80,77,72
// Lower series cy at same x: 94,72,65,52,44,44,40
const AREA_SERIES: AreaChartSeries = {
  upper: [130, 106, 98, 84, 80, 77, 72],
  lower: [94, 72, 65, 52, 44, 44, 40],
}

// BudgetGauge: 45%/25%/30% from WEB.dc.html lines 166–169
const GAUGE_LEGEND = [
  { label: 'Spent · $2,430', swatch: 'lime' as const },
  { label: 'Committed · $1,350', swatch: 'white' as const },
  { label: 'Remaining · $1,620', swatch: 'hatch' as const },
]
const GAUGE_LABELS = { w1: '45%', w2: '25%', pill: '30%' }

// CategoryBars: Groceries 95% / Entertainment 65% / Transportation 20% (WEB.dc.html lines 183–185)
const CATEGORY_ITEMS: CategoryBarItem[] = [
  { label: 'Groceries', pct: 95 },
  { label: 'Entertainment', pct: 65 },
  { label: 'Transportation', pct: 20 },
]

// Color swatch entries from @expense-tally/tokens
type ColorEntry = { name: string; value: string }

const COLOR_SWATCHES: ColorEntry[] = Object.entries(colors).map(([name, value]) => ({ name, value }))

// ─── Section wrapper ─────────────────────────────────────────────────────────

function Section({ eyebrow, title, children }: { eyebrow: string; title?: string; children: React.ReactNode }) {
  return (
    <section className="bg-white rounded-[26px] p-10 mb-6">
      <div className="text-[13px] font-semibold tracking-[0.04em] mb-1.5" style={{ color: colors.label }}>
        — {eyebrow}
      </div>
      {title && (
        <h2 className="text-[32px] font-semibold tracking-tight mb-8">{title}</h2>
      )}
      {children}
    </section>
  )
}

function SubLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[13px] font-semibold tracking-[0.04em] mb-4" style={{ color: colors.label }}>
      {children}
    </div>
  )
}

function Spec({ children }: { children: React.ReactNode }) {
  return (
    <div className="mt-3.5 font-mono text-[11px]" style={{ color: colors.muted }}>
      {children}
    </div>
  )
}

// ─── Page ────────────────────────────────────────────────────────────────────

export default function DesignSystemPage() {
  return (
    <div className="min-h-screen" style={{ background: colors.pageBg, padding: '40px 48px' }}>

      {/* Cover */}
      <header className="mb-8">
        <div className="text-[13px] font-semibold tracking-[0.04em] mb-2" style={{ color: colors.label }}>
          — EXPENSE TALLY
        </div>
        <h1 className="text-[48px] font-semibold tracking-tight">Design System</h1>
        <p className="mt-2 text-[16px]" style={{ color: colors.muted }}>
          Component gallery — Phase 2a reference surface. All tokens from{' '}
          <code className="font-mono text-[14px]">@expense-tally/tokens</code>.
        </p>
      </header>

      {/* Token Colors */}
      <Section eyebrow="WEB FOUNDATIONS" title="Color Tokens">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(120px, 1fr))' }}>
          {COLOR_SWATCHES.map(({ name, value }) => (
            <div key={name} className="flex flex-col gap-1.5">
              <div
                className="rounded-xl border"
                style={{
                  height: 56,
                  background: value,
                  borderColor: colors.hairline,
                }}
              />
              <div className="text-[11px] font-mono leading-tight" style={{ color: colors.navIdle }}>
                {name}
              </div>
              <div className="text-[10px] font-mono" style={{ color: colors.muted }}>
                {value}
              </div>
            </div>
          ))}
        </div>
      </Section>

      {/* WEB COMPONENTS */}
      <Section eyebrow="WEB COMPONENTS" title="Desktop Components">
        <div className="grid gap-10" style={{ gridTemplateColumns: '1fr 1fr' }}>

          {/* Buttons */}
          <div>
            <SubLabel>BUTTONS</SubLabel>
            <div className="flex flex-wrap gap-3 items-center">
              <Button variant="primary">Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="accent">Accent</Button>
              <Button variant="primary" icon="plus">With icon</Button>
            </div>
            <Spec>h 48 · radius pill · 15/600</Spec>
          </div>

          {/* Segmented Tabs */}
          <div>
            <SubLabel>SEGMENTED TABS</SubLabel>
            <TabsDemo />
          </div>

          {/* Inputs */}
          <div>
            <SubLabel>INPUTS</SubLabel>
            <InputsDemo />
          </div>

          {/* Badges */}
          <div>
            <SubLabel>BADGES &amp; STATUS</SubLabel>
            <div className="flex flex-wrap gap-3 items-center">
              <Badge variant="positive">+6%</Badge>
              <Badge variant="alert">+8%</Badge>
              <Badge variant="black">+9%</Badge>
              <Badge variant="percent" className="px-4 py-2 text-[14px]">85%</Badge>
              <Badge variant="tooltip" className="px-4 py-2 text-[14px]">$239.56</Badge>
              <Badge variant="positive" className="px-4 py-2 text-[14px]">30%</Badge>
            </div>
          </div>

        </div>

        {/* Avatar Set */}
        <div className="mt-10">
          <SubLabel>AVATARS</SubLabel>
          <div className="flex gap-4 items-center">
            <div className="flex flex-col items-center gap-1.5">
              <Avatar tone="lime" size={40}>R</Avatar>
              <span className="text-[11px] font-mono" style={{ color: colors.muted }}>lime</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Avatar tone="powder" size={40}>A</Avatar>
              <span className="text-[11px] font-mono" style={{ color: colors.muted }}>powder</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Avatar tone="black" size={40}>J</Avatar>
              <span className="text-[11px] font-mono" style={{ color: colors.muted }}>black</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Avatar tone="lime" size={32}>R</Avatar>
              <span className="text-[11px] font-mono" style={{ color: colors.muted }}>32px</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <Avatar tone="lime" size={48}>R</Avatar>
              <span className="text-[11px] font-mono" style={{ color: colors.muted }}>48px</span>
            </div>
          </div>
        </div>

        {/* DataTable */}
        <div className="mt-10">
          <SubLabel>DATA TABLE</SubLabel>
          <TableDemo />
          <Spec>header bg #F4F4EC · row h 52 · 1px #F0F0E8 dividers · lime checkbox on select</Spec>
        </div>
      </Section>

      {/* Charts */}
      <Section eyebrow="WEB COMPONENTS" title="Charts &amp; Widgets">
        <div className="grid gap-6" style={{ gridTemplateColumns: '1fr 320px' }}>

          {/* Left: AreaChart */}
          <div className="flex flex-col gap-6">
            <div>
              <SubLabel>AREA CHART — EXPENSE OVERVIEW</SubLabel>
              <AreaChart
                title="Expense Overview"
                value="$120.00"
                series={AREA_SERIES}
                focusLabel="$239.56"
                focusIndex={3}
              />
            </div>

            {/* Icon showcase */}
            <div>
              <SubLabel>ICONS (lucide-react)</SubLabel>
              <div className="flex flex-wrap gap-4">
                {(['search', 'plus', 'check', 'chevron-down', 'arrow-up-right', 'hand-coins', 'layers', 'calendar', 'bot', 'ellipsis'] as const).map((name) => (
                  <div key={name} className="flex flex-col items-center gap-1.5">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center"
                      style={{ background: colors.cream }}
                    >
                      <Icon name={name} size={18} />
                    </div>
                    <span className="text-[10px] font-mono" style={{ color: colors.muted }}>{name}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right rail: BudgetGauge + CategoryBars + AI card */}
          <div className="flex flex-col gap-6">

            {/* BudgetGauge */}
            <div
              className="rounded-[24px] border p-6"
              style={{ background: colors.white, borderColor: colors.border }}
            >
              <div className="flex items-center gap-2.5 mb-2">
                <span className="text-[17px] font-semibold flex-1">Budget Used</span>
                <Icon name="ellipsis" size={18} className="text-muted" />
              </div>
              <BudgetGauge
                legend={GAUGE_LEGEND}
                labels={GAUGE_LABELS}
                fractions={[0.45, 0.25, 0.30]}
              />
            </div>

            {/* CategoryBars — powder blue card */}
            <div>
              <SubLabel>TOP CATEGORIES</SubLabel>
              <CategoryBars variant="powder" items={CATEGORY_ITEMS} />
            </div>

            {/* AI card */}
            <div
              className="rounded-[24px] p-6"
              style={{ background: colors.black, color: colors.white }}
            >
              <div
                className="w-[42px] h-[42px] rounded-full flex items-center justify-center mb-3.5"
                style={{ background: 'rgba(231,254,85,.15)' }}
              >
                <Icon name="bot" size={20} className="text-lime" />
              </div>
              <div className="text-[17px] font-semibold">Ask Sundae AI</div>
              <div className="text-[13px] mt-1 leading-relaxed" style={{ color: colors.darkCardMuted }}>
                Get AI-powered tips to cut overspending this month.
              </div>
              <Button variant="accent" className="mt-4 w-full justify-center text-[14px] h-11">
                Start a chat
              </Button>
            </div>

          </div>
        </div>
      </Section>

    </div>
  )
}
