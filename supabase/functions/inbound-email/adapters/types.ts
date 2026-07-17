// Provider-neutral inbound-mail shapes + helpers. Mirrors the tested source of
// truth in packages/core/src/inbound-mail.ts — the Deno runtime cannot import
// the pnpm workspace package, so keep these in lockstep.

export type InboundAttachment = {
  filename: string
  mime: string
  contentBase64: string
  inline: boolean
}

export type ParsedInboundMail = {
  alias: string | null
  from: string
  subject: string
  attachments: InboundAttachment[]
  htmlBody?: string
  textBody?: string
}

export const INBOUND_MAIL_DOMAIN = 'in.expensetally.com'

export const SUPPORTED_RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
])

export function extFromMime(mime: string): string {
  return (
    {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/heic': 'heic',
      'application/pdf': 'pdf',
    } as Record<string, string>
  )[mime.toLowerCase()] ?? 'bin'
}

export function extractAlias(recipient: string, mailDomain: string): string | null {
  const at = recipient.lastIndexOf('@')
  if (at <= 0) return null
  const local = recipient.slice(0, at).trim().toLowerCase()
  const domain = recipient.slice(at + 1).trim().toLowerCase()
  if (domain !== mailDomain.toLowerCase() || !local) return null
  return local
}

export function isTrustedSender(from: string, trusted: string[]): boolean {
  const f = from.trim().toLowerCase()
  return trusted.some((t) => t.trim().toLowerCase() === f)
}

export function pickReceiptAttachments(mail: ParsedInboundMail): InboundAttachment[] {
  return mail.attachments.filter((a) => SUPPORTED_RECEIPT_MIMES.has(a.mime.toLowerCase()))
}
