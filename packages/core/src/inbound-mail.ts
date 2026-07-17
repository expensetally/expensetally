export const INBOUND_MAIL_DOMAIN = 'in.expensetally.com'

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

/**
 * Extracts the lowercased local-part (alias) from an email address
 * that matches the given domain.
 * Returns null if the address doesn't match the domain or is invalid.
 */
export function extractAlias(recipient: string, mailDomain: string): string | null {
  if (!recipient || typeof recipient !== 'string') {
    return null
  }

  const atIndex = recipient.indexOf('@')
  if (atIndex === -1) {
    return null
  }

  const domain = recipient.slice(atIndex + 1)
  if (domain.toLowerCase() !== mailDomain.toLowerCase()) {
    return null
  }

  const localPart = recipient.slice(0, atIndex)
  return localPart.toLowerCase()
}

/**
 * Checks if a sender is in the trusted list (case-insensitive).
 */
export function isTrustedSender(from: string, trusted: string[]): boolean {
  const fromLower = (from ?? '').trim().toLowerCase()
  return trusted.some((t) => t.trim().toLowerCase() === fromLower)
}

/**
 * Parses a Postmark inbound webhook payload into a normalized ParsedInboundMail.
 * Defensive: all field accesses are optional, returns safe defaults if fields are missing.
 */
export function parsePostmarkInbound(payload: unknown): ParsedInboundMail {
  const p = payload as Record<string, any>

  const fromEmail = (p?.FromFull?.Email ?? p?.From ?? '').toLowerCase()
  const originalRecipient = p?.OriginalRecipient ?? p?.ToFull?.[0]?.Email ?? ''
  const subject = p?.Subject ?? ''

  const attachments: InboundAttachment[] = []
  if (Array.isArray(p?.Attachments)) {
    for (const att of p.Attachments) {
      if (att && typeof att === 'object') {
        attachments.push({
          filename: att.Name ?? 'attachment',
          mime: (att.ContentType ?? 'application/octet-stream').toLowerCase(),
          contentBase64: att.Content ?? '',
          inline: !!att.ContentID,
        })
      }
    }
  }

  return {
    from: fromEmail,
    alias: extractAlias(originalRecipient, INBOUND_MAIL_DOMAIN),
    subject,
    attachments,
    htmlBody: p?.HtmlBody ?? undefined,
    textBody: p?.TextBody ?? undefined,
  }
}

/**
 * Supported MIME types for receipt attachments.
 */
export const SUPPORTED_RECEIPT_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/heic',
  'application/pdf',
])

/**
 * Filters attachments to only those with supported receipt MIME types.
 * Includes inline images.
 */
export function pickReceiptAttachments(mail: ParsedInboundMail): InboundAttachment[] {
  return mail.attachments.filter((att) => SUPPORTED_RECEIPT_MIMES.has(att.mime))
}
