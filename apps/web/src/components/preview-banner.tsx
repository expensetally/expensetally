import { colors } from '@expense-tally/tokens'

/**
 * PreviewBanner — a small pill marking a non-live, sample-data surface.
 *
 * Server-component-safe (no client hooks). Composed from token colors only.
 * Use on any aspirational / preview page so it's unmistakably non-live.
 */
export function PreviewBanner({
  label = 'Preview — sample data',
}: {
  label?: string
}) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 6,
        background: colors.powderBlue,
        color: colors.navIdle,
        fontSize: 12,
        fontWeight: 600,
        letterSpacing: '0.01em',
        padding: '5px 12px',
        borderRadius: 9999,
        whiteSpace: 'nowrap',
      }}
    >
      {/* Inline SVG sparkle — no client import needed, server-safe */}
      <svg
        width={13}
        height={13}
        viewBox="0 0 24 24"
        fill="none"
        stroke={colors.navIdle}
        strokeWidth={2}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        {/* Lucide "sparkles" paths */}
        <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z" />
        <path d="M20 3v4" />
        <path d="M22 5h-4" />
        <path d="M4 17v2" />
        <path d="M5 18H3" />
      </svg>
      {label}
    </span>
  )
}
