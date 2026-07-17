export const MAX_QUEUE = 25

export type CaptureItem = {
  id: string
  localUri: string
  ext: 'jpg' | 'png' | 'webp' | 'heic' | 'pdf'
  createdAt: string
  attempts: number
  state: 'queued' | 'uploading'
}

const byAge = (a: CaptureItem, b: CaptureItem) => a.createdAt.localeCompare(b.createdAt)

export function enqueueCapture(
  queue: CaptureItem[],
  item: Omit<CaptureItem, 'attempts' | 'state'>
): CaptureItem[] {
  const next = [...queue, { ...item, attempts: 0, state: 'queued' as const }]
  if (next.length <= MAX_QUEUE) return next
  const candidates = next.filter((i) => i.state === 'queued' && i.id !== item.id).sort(byAge)
  const oldestQueued = candidates[0]
  // All existing items are mid-upload: allow a temporary +1 overflow rather
  // than losing the new capture.
  if (!oldestQueued) return next
  return next.filter((i) => i !== oldestQueued)
}

export function nextUploadable(queue: CaptureItem[]): CaptureItem | null {
  return [...queue].filter((i) => i.state === 'queued').sort(byAge)[0] ?? null
}

export function markUploading(queue: CaptureItem[], id: string): CaptureItem[] {
  return queue.map((i) => (i.id === id ? { ...i, state: 'uploading' as const } : i))
}

export function markDone(queue: CaptureItem[], id: string): CaptureItem[] {
  return queue.filter((i) => i.id !== id)
}

export function markFailed(queue: CaptureItem[], id: string): CaptureItem[] {
  return queue.map((i) =>
    i.id === id ? { ...i, state: 'queued' as const, attempts: i.attempts + 1 } : i
  )
}
