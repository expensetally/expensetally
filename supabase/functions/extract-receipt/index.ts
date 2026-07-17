import { createClient } from 'npm:@supabase/supabase-js@2'
import { needsReview, type ExtractionProvider } from './providers/types.ts'
import { mockProvider } from './providers/mock.ts'
import { makeMindeeProvider } from './providers/mindee.ts'

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
)

function pickProvider(): ExtractionProvider {
  const which = Deno.env.get('EXTRACTION_PROVIDER') ?? 'mock'
  if (which === 'mindee') {
    const key = Deno.env.get('MINDEE_API_KEY')
    if (key) return makeMindeeProvider(key)
    console.warn('EXTRACTION_PROVIDER=mindee but MINDEE_API_KEY missing — using mock')
  }
  return mockProvider
}

const SUPPORTED = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'application/pdf'])

function mimeFromPath(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  return (
    {
      jpg: 'image/jpeg',
      jpeg: 'image/jpeg',
      png: 'image/png',
      webp: 'image/webp',
      heic: 'image/heic',
      pdf: 'application/pdf',
    } as Record<string, string>
  )[ext] ?? 'application/octet-stream'
}

type QueueMessage = {
  msg_id: number
  read_ct: number
  message: { receipt_id: string; storage_path: string }
}

const MAX_ATTEMPTS = 5

async function processOne(msg: QueueMessage, provider: ExtractionProvider): Promise<'ok' | 'failed'> {
  const { receipt_id, storage_path } = msg.message
  const mark = (patch: Record<string, unknown>) =>
    supabase.from('receipts').update(patch).eq('id', receipt_id)

  // Poison-message guard: after MAX_ATTEMPTS visibility windows, stop retrying
  // and surface a visible, explained failure instead of looping forever.
  if (msg.read_ct > MAX_ATTEMPTS) {
    await mark({
      extraction_status: 'failed',
      extraction_provider: provider.name,
      raw_extraction: { error: `extraction retries exhausted after ${MAX_ATTEMPTS} attempts` },
    })
    await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
    return 'failed'
  }

  await mark({ extraction_status: 'processing' })

  const mime = mimeFromPath(storage_path)
  if (!SUPPORTED.has(mime)) {
    // Non-retryable: record why, keep the original, archive the message.
    await mark({
      extraction_status: 'failed',
      extraction_provider: provider.name,
      raw_extraction: { error: `unsupported file type: ${mime}` },
    })
    await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
    return 'failed'
  }

  const { data: blob, error: dlError } = await supabase.storage.from('receipts').download(storage_path)
  if (dlError || !blob) {
    await mark({
      extraction_status: 'failed',
      extraction_provider: provider.name,
      raw_extraction: { error: `object not found: ${storage_path}` },
    })
    await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
    return 'failed'
  }

  // Provider errors are retryable: they throw WITHOUT archiving — the message
  // reappears after the visibility timeout; the stale sweep is the backstop.
  const bytes = new Uint8Array(await blob.arrayBuffer())
  const { fields, raw } = await provider.extract(bytes, mime)

  await mark({
    extraction_status: 'done',
    extraction_provider: provider.name,
    raw_extraction: raw,
    extracted: { ...fields, needs_review: needsReview(fields) },
  })
  await supabase.rpc('queue_archive_extraction', { msg_id: msg.msg_id })
  return 'ok'
}

Deno.serve(async (_req) => {
  const provider = pickProvider()
  let processed = 0
  let failed = 0

  const { data: batch, error } = await supabase.rpc('queue_read_extraction', { batch: 5 })
  if (error) {
    return Response.json({ error: error.message }, { status: 500 })
  }

  for (const msg of (batch ?? []) as QueueMessage[]) {
    try {
      const outcome = await processOne(msg, provider)
      if (outcome === 'ok') processed++
      else failed++
    } catch (e) {
      // retryable — leave the message for the next visibility window
      console.error(`receipt ${msg.message?.receipt_id}: ${e instanceof Error ? e.message : e}`)
      failed++
    }
  }

  const { count } = await supabase
    .from('receipts')
    .select('id', { count: 'exact', head: true })
    .in('extraction_status', ['pending', 'processing'])

  return Response.json({ processed, failed, remaining: count ?? 0 })
})
