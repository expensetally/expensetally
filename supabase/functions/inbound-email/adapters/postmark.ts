// The ONLY place the mail vendor is named. Normalizes a Postmark inbound-webhook
// JSON payload into the provider-neutral ParsedInboundMail. Lockstep copy of
// parsePostmarkInbound in packages/core/src/inbound-mail.ts (tested there).
import {
  extractAlias,
  INBOUND_MAIL_DOMAIN,
  type InboundAttachment,
  type ParsedInboundMail,
} from './types.ts'

// deno-lint-ignore no-explicit-any
export function parseInbound(payload: any): ParsedInboundMail {
  const p = payload ?? {}
  const from = String(p?.FromFull?.Email ?? p?.From ?? '').trim().toLowerCase()

  const recipient = String(
    p?.OriginalRecipient ??
      (Array.isArray(p?.ToFull) && p.ToFull[0]?.Email) ??
      ''
  )
  const alias = recipient ? extractAlias(recipient, INBOUND_MAIL_DOMAIN) : null

  const attachments: InboundAttachment[] = Array.isArray(p?.Attachments)
    ? p.Attachments.map((a: Record<string, unknown>) => ({
        filename: String(a?.Name ?? ''),
        mime: String(a?.ContentType ?? '').toLowerCase(),
        contentBase64: String(a?.Content ?? ''),
        inline: Boolean(a?.ContentID),
      })).filter((a: InboundAttachment) => a.contentBase64.length > 0)
    : []

  const htmlBody = typeof p?.HtmlBody === 'string' && p.HtmlBody.length > 0 ? p.HtmlBody : undefined
  const textBody = typeof p?.TextBody === 'string' && p.TextBody.length > 0 ? p.TextBody : undefined

  return { alias, from, subject: String(p?.Subject ?? ''), attachments, htmlBody, textBody }
}
