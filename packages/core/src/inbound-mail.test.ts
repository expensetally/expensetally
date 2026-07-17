import { describe, it, expect } from 'vitest'
import {
  parsePostmarkInbound,
  extractAlias,
  isTrustedSender,
  pickReceiptAttachments,
  INBOUND_MAIL_DOMAIN,
} from './inbound-mail'
import { postmarkSample } from './fixtures/postmark-sample'

describe('extractAlias', () => {
  it('pulls the lowercased local-part of the matching recipient', () => {
    expect(extractAlias('u-ABC123@in.expensetally.com', INBOUND_MAIL_DOMAIN)).toBe('u-abc123')
  })
  it('ignores addresses on other domains', () => {
    expect(extractAlias('someone@gmail.com', INBOUND_MAIL_DOMAIN)).toBeNull()
  })
  it('returns null on garbage', () => {
    expect(extractAlias('', INBOUND_MAIL_DOMAIN)).toBeNull()
    expect(extractAlias('not-an-email', INBOUND_MAIL_DOMAIN)).toBeNull()
  })
})

describe('isTrustedSender', () => {
  it('is case-insensitive membership', () => {
    expect(isTrustedSender('Boss@Work.com', ['boss@work.com'])).toBe(true)
    expect(isTrustedSender('x@y.com', ['boss@work.com'])).toBe(false)
    expect(isTrustedSender('x@y.com', [])).toBe(false)
  })
  it('tolerates surrounding whitespace on either side', () => {
    expect(isTrustedSender('  boss@work.com  ', ['boss@work.com'])).toBe(true)
    expect(isTrustedSender('boss@work.com', [' boss@work.com '])).toBe(true)
  })
})

describe('parsePostmarkInbound', () => {
  it('normalizes the Postmark payload', () => {
    const m = parsePostmarkInbound(postmarkSample)
    expect(m.from).toBe(postmarkSample.FromFull.Email.toLowerCase())
    expect(m.alias).toBe(extractAlias(postmarkSample.OriginalRecipient, INBOUND_MAIL_DOMAIN))
    expect(m.attachments.length).toBe(postmarkSample.Attachments.length)
    expect(m.attachments.some((a) => a.inline)).toBe(true)
    expect(m.htmlBody).toBeTruthy()
  })
  it('tolerates missing fields without throwing', () => {
    const m = parsePostmarkInbound({})
    expect(m.from).toBe('')
    expect(m.alias).toBeNull()
    expect(m.attachments).toEqual([])
  })
})

describe('pickReceiptAttachments', () => {
  it('keeps only supported receipt mimes, including inline images', () => {
    const picked = pickReceiptAttachments(parsePostmarkInbound(postmarkSample))
    expect(picked.every((a) => ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'].includes(a.mime))).toBe(true)
    expect(picked.length).toBeGreaterThan(0)
  })
})
