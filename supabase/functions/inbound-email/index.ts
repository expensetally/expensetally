import { createClient } from 'npm:@supabase/supabase-js@2'
import { parseInbound } from './adapters/postmark.ts'
import {
  extFromMime,
  isTrustedSender,
  pickReceiptAttachments,
  type ParsedInboundMail,
} from './adapters/types.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

function decodeBase64(b64: string): Uint8Array {
  const clean = b64.replace(/\s/g, '')
  const bin = atob(clean)
  const bytes = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i)
  return bytes
}

// Insert an inbound_emails row and return the response payload. Used by the
// terminal paths that create no receipts (unresolved / quarantined).
async function record(
  id: string,
  fields: {
    user_id: string | null
    alias: string | null
    from_address: string
    subject: string
    raw_ref: string
    status: 'processed' | 'quarantined' | 'bounced' | 'failed'
    failure_reason?: string
    receipt_ids?: string[]
  }
) {
  await supabase.from('inbound_emails').insert({
    id,
    user_id: fields.user_id,
    alias: fields.alias ?? '',
    from_address: fields.from_address,
    subject: fields.subject,
    raw_ref: fields.raw_ref,
    status: fields.status,
    failure_reason: fields.failure_reason ?? null,
    receipt_ids: fields.receipt_ids ?? [],
  })
  return { status: fields.status, inbound_email_id: id, receipts: fields.receipt_ids?.length ?? 0 }
}

Deno.serve(async (req) => {
  // 1. Auth via Vault-stored shared secret (never leaves Postgres).
  const token = new URL(req.url).searchParams.get('token') ?? ''
  const { data: ok, error: authErr } = await supabase.rpc('verify_inbound_token', { candidate: token })
  if (authErr || ok !== true) {
    return Response.json({ error: 'unauthorized' }, { status: 401 })
  }

  const inboundId = crypto.randomUUID()
  let mail: ParsedInboundMail
  const rawRef = `${inboundId}.json`

  try {
    const payload = await req.json()
    mail = parseInbound(payload)

    // 2. Store the raw payload first — evidence before anything can fail.
    await supabase.storage
      .from('inbound-mail')
      .upload(rawRef, new Blob([JSON.stringify(payload)], { type: 'application/json' }), { upsert: true })

    // 3. Resolve alias → user.
    if (!mail.alias) {
      return Response.json(
        await record(inboundId, { user_id: null, alias: mail.alias, from_address: mail.from, subject: mail.subject, raw_ref: rawRef, status: 'failed', failure_reason: 'no alias on recipient' })
      )
    }
    const { data: user } = await supabase.from('users').select('id, email').eq('inbound_alias', mail.alias).maybeSingle()
    if (!user) {
      return Response.json(
        await record(inboundId, { user_id: null, alias: mail.alias, from_address: mail.from, subject: mail.subject, raw_ref: rawRef, status: 'failed', failure_reason: 'unresolved alias' })
      )
    }

    // 4. Sender validation: signup email + verified sender_addresses.
    const { data: senders } = await supabase.from('sender_addresses').select('email').eq('user_id', user.id).not('verified_at', 'is', null)
    const trusted = [user.email, ...(senders ?? []).map((s) => s.email)]
    if (!isTrustedSender(mail.from, trusted)) {
      return Response.json(
        await record(inboundId, { user_id: user.id, alias: mail.alias, from_address: mail.from, subject: mail.subject, raw_ref: rawRef, status: 'quarantined', failure_reason: 'sender not recognized' })
      )
    }

    // 5. Insert the inbound_emails row NOW (provisional) so receipts can FK to
    //    it. Final status is patched below once we know the receipt count.
    await supabase.from('inbound_emails').insert({
      id: inboundId,
      user_id: user.id,
      alias: mail.alias,
      from_address: mail.from,
      subject: mail.subject,
      raw_ref: rawRef,
      status: 'processed',
      receipt_ids: [],
    })

    // 6. Turn supported attachments into receipts (existing trigger enqueues).
    const receiptIds: string[] = []
    const picked = pickReceiptAttachments(mail)

    for (const att of picked) {
      const receiptId = crypto.randomUUID()
      const path = `${user.id}/${receiptId}.${extFromMime(att.mime)}`
      const { error: upErr } = await supabase.storage
        .from('receipts')
        .upload(path, new Blob([decodeBase64(att.contentBase64)], { type: att.mime }), { contentType: att.mime, upsert: true })
      if (upErr) continue
      const { error: insErr } = await supabase.from('receipts').insert({
        id: receiptId,
        user_id: user.id,
        storage_path: path,
        channel: 'email',
        inbound_email_id: inboundId,
      })
      if (!insErr) receiptIds.push(receiptId)
    }

    // 7. HTML-only fallback: store the HTML as a receipt. The extraction worker
    //    sees an unsupported .html type and marks it a visible "failed" receipt
    //    the user can open and enter manually — one uniform path, never a drop.
    if (picked.length === 0 && mail.htmlBody) {
      const receiptId = crypto.randomUUID()
      const path = `${user.id}/${receiptId}.html`
      const { error: upErr } = await supabase.storage
        .from('receipts')
        .upload(path, new Blob([mail.htmlBody], { type: 'text/html' }), { upsert: true })
      if (!upErr) {
        const { error: insErr } = await supabase.from('receipts').insert({
          id: receiptId,
          user_id: user.id,
          storage_path: path,
          channel: 'email',
          inbound_email_id: inboundId,
        })
        if (!insErr) receiptIds.push(receiptId)
      }
    }

    // 8. Patch the provisional row to its final status.
    const bounced = receiptIds.length === 0
    await supabase
      .from('inbound_emails')
      .update({
        status: bounced ? 'bounced' : 'processed',
        failure_reason: bounced ? 'no receipt attachment found' : null,
        receipt_ids: receiptIds,
      })
      .eq('id', inboundId)

    if (!bounced) {
      supabase.functions.invoke('extract-receipt', { body: { source: 'inbound-email' } }).catch(() => {})
    }
    return Response.json({
      status: bounced ? 'bounced' : 'processed',
      inbound_email_id: inboundId,
      receipts: receiptIds.length,
    })
  } catch (e) {
    console.error(`inbound-email ${inboundId}: ${e instanceof Error ? e.message : e}`)
    // Best-effort visible failure rather than a 500 (avoids provider retries).
    try {
      await supabase
        .from('inbound_emails')
        .upsert({ id: inboundId, user_id: null, alias: '', from_address: '', subject: '', raw_ref: rawRef, status: 'failed', failure_reason: `internal error: ${e instanceof Error ? e.message : 'unknown'}` })
    } catch { /* best-effort */ }
    return Response.json({ status: 'failed', inbound_email_id: inboundId, receipts: 0 })
  }
})
