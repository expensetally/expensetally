interface StatCardProps {
  label: string
  value: string
  subLine?: string
}

/**
 * Surface card showing a big number, a label, and an optional sub-line.
 * Matches the design-system stat tile: surface bg, rounded-3xl, generous padding.
 */
export function StatCard({ label, value, subLine }: StatCardProps) {
  return (
    <div className="rounded-3xl bg-[var(--et-surface)] px-6 py-5 flex flex-col gap-1 min-w-[160px]">
      <span
        className="text-2xl font-semibold leading-tight text-[var(--et-ink)] tabular-nums"
        aria-label={`${label}: ${value}`}
      >
        {value}
      </span>
      <span className="text-sm text-[var(--et-muted)]">{label}</span>
      {subLine && (
        <span className="text-xs text-[var(--et-muted)] mt-0.5">{subLine}</span>
      )}
    </div>
  )
}
