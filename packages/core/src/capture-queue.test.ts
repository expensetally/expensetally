import { describe, it, expect } from 'vitest'
import {
  enqueueCapture,
  nextUploadable,
  markUploading,
  markDone,
  markFailed,
  MAX_QUEUE,
  type CaptureItem,
} from './capture-queue'

const item = (id: string, createdAt = '2026-07-15T10:00:00Z'): Omit<CaptureItem, 'attempts' | 'state'> => ({
  id,
  localUri: `file:///${id}.jpg`,
  ext: 'jpg',
  createdAt,
})

describe('capture queue transitions', () => {
  it('enqueues with attempts 0 and state queued', () => {
    const q = enqueueCapture([], item('a'))
    expect(q).toHaveLength(1)
    expect(q[0]).toMatchObject({ id: 'a', attempts: 0, state: 'queued' })
  })

  it('caps the queue at MAX_QUEUE by dropping the oldest queued item', () => {
    let q: CaptureItem[] = []
    for (let i = 0; i < MAX_QUEUE; i++) q = enqueueCapture(q, item(`i${i}`, `2026-07-15T10:00:${String(i).padStart(2, '0')}Z`))
    q = enqueueCapture(q, item('overflow', '2026-07-15T11:00:00Z'))
    expect(q).toHaveLength(MAX_QUEUE)
    expect(q.find((x) => x.id === 'i0')).toBeUndefined()
    expect(q.find((x) => x.id === 'overflow')).toBeDefined()
  })

  it('nextUploadable returns the oldest queued item, skipping uploading ones', () => {
    let q = enqueueCapture([], item('a', '2026-07-15T09:00:00Z'))
    q = enqueueCapture(q, item('b', '2026-07-15T10:00:00Z'))
    q = markUploading(q, 'a')
    expect(nextUploadable(q)?.id).toBe('b')
  })

  it('nextUploadable returns null for an empty or fully-uploading queue', () => {
    expect(nextUploadable([])).toBeNull()
    const q = markUploading(enqueueCapture([], item('a')), 'a')
    expect(nextUploadable(q)).toBeNull()
  })

  it('markDone removes; markFailed requeues with attempts+1', () => {
    let q = enqueueCapture([], item('a'))
    q = markUploading(q, 'a')
    q = markFailed(q, 'a')
    expect(q[0]).toMatchObject({ state: 'queued', attempts: 1 })
    q = markDone(q, 'a')
    expect(q).toHaveLength(0)
  })

  it('transitions are immutable (input arrays untouched)', () => {
    const q1 = enqueueCapture([], item('a'))
    const q2 = markUploading(q1, 'a')
    expect(q1[0]!.state).toBe('queued')
    expect(q2[0]!.state).toBe('uploading')
  })

  it('allows temporary overflow instead of dropping the new capture when all slots are uploading', () => {
    let q: CaptureItem[] = []
    for (let i = 0; i < MAX_QUEUE; i++) q = enqueueCapture(q, item(`i${i}`, `2026-07-15T10:00:${String(i).padStart(2, '0')}Z`))
    for (const it2 of [...q]) q = markUploading(q, it2.id)
    q = enqueueCapture(q, item('fresh', '2026-07-15T11:00:00Z'))
    expect(q).toHaveLength(MAX_QUEUE + 1)
    expect(q.find((x) => x.id === 'fresh')).toMatchObject({ state: 'queued' })
  })
})
