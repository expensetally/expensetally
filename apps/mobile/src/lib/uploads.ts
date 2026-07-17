/**
 * uploads.ts — Offline capture queue IO shell (Task 2B-3)
 *
 * Drives the pure capture-queue state machine (packages/core) with actual
 * AsyncStorage persistence, Supabase Storage upload, and receipts row insert.
 *
 * Key design choices:
 * - Queue is persisted to AsyncStorage BEFORE the first network attempt.
 * - An item is removed only after BOTH the storage upload AND the receipts
 *   insert succeed. Either failure → markFailed (item stays, retried next drain).
 * - Module-level `draining` lock: only one drain loop runs at a time.
 * - Network listener subscribes ONCE at module scope (mirrors AppState pattern
 *   in lib/supabase.ts). Guard: isConnected && isInternetReachable !== false.
 * - Drain trigger on app start lives in apps/mobile/src/app/index.tsx mount
 *   effect (single clear location, co-located with the other capture logic).
 */

import AsyncStorage from '@react-native-async-storage/async-storage'
import * as Network from 'expo-network'
import * as Crypto from 'expo-crypto'
import {
  enqueueCapture,
  nextUploadable,
  markUploading,
  markDone,
  markFailed,
} from '@expense-tally/core'
import type { CaptureItem } from '@expense-tally/core'
import { supabase } from './supabase'
import type { CapturedImage } from './scanner'

// ── Constants ────────────────────────────────────────────────────────────────

const QUEUE_KEY = 'et.captureQueue.v1'

const CONTENT_TYPES: Record<string, string> = {
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  heic: 'image/heic',
  pdf: 'application/pdf',
}

// ── Module-level state ───────────────────────────────────────────────────────

/** True while a drain loop is executing — prevents concurrent drains. */
let draining = false

// ── Persistence helpers ──────────────────────────────────────────────────────

async function loadQueue(): Promise<CaptureItem[]> {
  try {
    const raw = await AsyncStorage.getItem(QUEUE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as CaptureItem[]) : []
  } catch {
    return []
  }
}

async function saveQueue(queue: CaptureItem[]): Promise<void> {
  try {
    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue))
  } catch {
    // Storage failure: queue lives in memory for this session; will persist on
    // next successful write.
  }
}

// ── Upload a single item ─────────────────────────────────────────────────────

async function uploadItem(
  item: CaptureItem,
  uid: string
): Promise<'done' | 'failed'> {
  const { id, localUri, ext } = item
  const storagePath = `${uid}/${id}.${ext}`
  const contentType = CONTENT_TYPES[ext] ?? 'application/octet-stream'

  try {
    // Fetch the local file as a blob (works in both native and web contexts)
    const response = await fetch(localUri)
    const blob = await response.blob()

    // 1. Storage upload
    const { error: storageError } = await supabase.storage
      .from('receipts')
      .upload(storagePath, blob, { contentType, upsert: true })

    if (storageError) {
      console.warn('[uploads] storage upload failed:', storageError.message)
      return 'failed'
    }

    // 2. receipts row insert
    const { error: insertError } = await supabase
      .from('receipts')
      .insert({ id, user_id: uid, storage_path: storagePath, channel: 'photo' })

    if (insertError) {
      console.warn('[uploads] receipts insert failed:', insertError.message)
      return 'failed'
    }

    // 3. Fire-and-forget extraction kick
    supabase.functions
      .invoke('extract-receipt', { body: { source: 'mobile' } })
      .catch(() => {
        // Kick is best-effort; extraction cron will pick it up regardless.
      })

    return 'done'
  } catch (err) {
    console.warn('[uploads] unexpected error during upload:', err)
    return 'failed'
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

/**
 * drainQueue — process all queued items sequentially (FIFO).
 *
 * Returns { uploaded, waiting } for the capture screen status line.
 * Safe to call concurrently — the lock ensures at most one loop runs.
 */
export async function drainQueue(): Promise<{ uploaded: number; waiting: number }> {
  if (draining) {
    // Another drain is running; let it handle the queue.
    const q = await loadQueue()
    const waiting = q.filter((i) => i.state === 'queued').length
    return { uploaded: 0, waiting }
  }

  draining = true
  let uploaded = 0

  try {
    // Guard: check auth before touching network
    const {
      data: { user },
    } = await supabase.auth.getUser()
    if (!user) {
      // Not signed in — queue persists; will drain after sign-in.
      const q = await loadQueue()
      return { uploaded: 0, waiting: q.filter((i) => i.state === 'queued').length }
    }

    const uid = user.id

    let queue = await loadQueue()

    // Reset any items stuck in 'uploading' from a previous crashed session
    const resetQueue = queue.map((i) =>
      i.state === 'uploading' ? { ...i, state: 'queued' as const } : i
    )
    if (resetQueue.some((i, idx) => i.state !== queue[idx]?.state)) {
      queue = resetQueue
      await saveQueue(queue)
    }

    while (true) {
      const item = nextUploadable(queue)
      if (!item) break

      // Mark uploading and persist
      queue = markUploading(queue, item.id)
      await saveQueue(queue)

      const result = await uploadItem(item, uid)

      if (result === 'done') {
        queue = markDone(queue, item.id)
        uploaded++
      } else {
        queue = markFailed(queue, item.id)
      }

      await saveQueue(queue)
    }

    const waiting = queue.filter((i) => i.state === 'queued').length
    return { uploaded, waiting }
  } finally {
    draining = false
  }
}

/**
 * enqueueAndDrain — add images to the queue then drain.
 *
 * Called by the capture screen's onCaptured handler.
 */
export async function enqueueAndDrain(images: CapturedImage[]): Promise<void> {
  let queue = await loadQueue()

  for (const image of images) {
    const id = Crypto.randomUUID()
    queue = enqueueCapture(queue, {
      id,
      localUri: image.localUri,
      ext: image.ext,
      createdAt: new Date().toISOString(),
    })
  }

  // Persist BEFORE any network attempt (override 3)
  await saveQueue(queue)

  await drainQueue()
}

// ── Network listener (subscribed once at module scope) ───────────────────────

Network.addNetworkStateListener((state) => {
  if (state.isConnected && state.isInternetReachable !== false) {
    // Don't await — fire-and-forget; drain lock prevents overlap
    drainQueue().catch(() => {})
  }
})
