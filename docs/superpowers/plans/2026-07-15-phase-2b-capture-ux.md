# Phase 2B: Mobile Capture UX Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Phase 2 exit criterion — a photographed receipt becomes a clean, categorized expense in seconds — plus manual entry, an offline capture queue that never loses a receipt, and an expenses list that shows every state.

**Architecture:** Capture becomes the app's landing screen (`DocumentScanner` abstraction over expo-camera + image-picker). Captures enter a persisted offline queue → upload to `receipts` storage → insert `receipts` row (Phase 2A pipeline extracts within seconds) → review screen pre-filled from `receipts.extracted` with low-confidence fields highlighted → save inserts the `expenses` row (origin `receipt`) and optionally a merchant rule. Manual entry inserts origin `manual` directly. The expenses list is the status surface (processing / needs-review / failed badges).

**Tech Stack:** Expo SDK 57 (expo-camera, expo-image-picker, expo-network, expo-image), @expense-tally/core (extraction schema, merchants, money), AsyncStorage, existing Supabase client.

## Global Constraints

- **🚫 NO GIT COMMITS without explicit user permission** — ask at every commit step.
- **No Docker / no local Supabase; no device or simulator available.** Verification = `pnpm --filter mobile typecheck`, `npx expo export --platform web`, core vitest, and where possible node-script checks against the remote dev project (demo user demo@expensetally.dev / ExpenseTally-Dev1!). State plainly in reports what was NOT verifiable on-device (camera capture, offline transitions). **Do not claim device behavior was tested.**
- Design tokens from `apps/mobile/src/lib/theme.ts` ONLY (cream/lime/black pill system; radii 26/999; muted #6F7168). Follow `docs/design-system.md` §2 component anatomy and `docs/ux-research.md` Flows 1–2 patterns. Copy is ours, plain-spoken.
- Money: display via `formatMinor`; user amount input via `parseAmountToMinor`; DB writes send `amount_minor` as a JS number (`Number(bigint)` — receipt-scale values are safe; arithmetic stays bigint).
- Storage path MUST be `${user.id}/${receiptId}.${ext}` (bucket policy enforces the prefix; Phase 2A worker infers mime from the extension — use jpg/png/webp/heic/pdf only).
- `receipts.extracted` shape: `extractedFieldsSchema` fields + `needs_review: boolean` (decision #16). Parse defensively — extraction may be partial or absent.
- The ONE native seam is the `DocumentScanner` interface. Zero platform-specific code paths elsewhere. VisionKit/ML Kit edge-detection adapter is a documented follow-up once device testing exists (needs a dev build); expo-camera is the V1 implementation behind the same interface.
- Accessibility: every interactive element gets `accessibilityRole` (+ label where text isn't the label); min touch target 48; errors use `accessibilityRole="alert"`.
- Never lose a capture: queue items persist in AsyncStorage before any network call and are removed only after BOTH storage upload and row insert succeed.
- Offline queue item cap 25 (backstop against unbounded storage); oldest processed first (FIFO).
- No new dependencies beyond: `expo-camera`, `expo-image-picker`, `expo-network`, `expo-image`, `expo-crypto` (all Expo SDK modules). Anything else needs a stop-and-ask.

---

### Task 1: Core capture-queue transitions (TDD)

**Files:**
- Create: `packages/core/src/capture-queue.ts`
- Modify: `packages/core/src/index.ts` (add export)
- Test: `packages/core/src/capture-queue.test.ts`

**Interfaces:**
- Consumes: nothing new.
- Produces (the pure state machine the mobile IO shell drives):
  - `type CaptureItem = { id: string; localUri: string; ext: 'jpg' | 'png' | 'webp' | 'heic' | 'pdf'; createdAt: string; attempts: number; state: 'queued' | 'uploading' }`
  - `enqueueCapture(queue: CaptureItem[], item: Omit<CaptureItem, 'attempts' | 'state'>): CaptureItem[]` — appends with attempts 0/state queued; drops the OLDEST queued item beyond cap 25
  - `nextUploadable(queue: CaptureItem[]): CaptureItem | null` — oldest `queued` item
  - `markUploading(queue: CaptureItem[], id: string): CaptureItem[]`
  - `markDone(queue: CaptureItem[], id: string): CaptureItem[]` — removes the item
  - `markFailed(queue: CaptureItem[], id: string): CaptureItem[]` — back to `queued`, attempts+1
  - `MAX_QUEUE = 25`

- [ ] **Step 1: Write the failing tests**

`packages/core/src/capture-queue.test.ts`:
```ts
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
})
```

- [ ] **Step 2: Run to verify RED** — `pnpm --filter @expense-tally/core test -- capture-queue` → `Cannot find module './capture-queue'`

- [ ] **Step 3: Implement**

`packages/core/src/capture-queue.ts`:
```ts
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
  const oldestQueued = [...next].filter((i) => i.state === 'queued').sort(byAge)[0]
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
```

Add `export * from './capture-queue'` to `packages/core/src/index.ts`.

- [ ] **Step 4: GREEN** — `pnpm --filter @expense-tally/core test && pnpm --filter @expense-tally/core typecheck` → all pass (37 prior + 6 new).

- [ ] **Step 5: Commit (gated)** — `feat(core): capture queue state transitions`

---

### Task 2: Scanner seam + capture landing screen + navigation restructure

**Files:**
- Create: `apps/mobile/src/lib/scanner.ts`, `apps/mobile/src/app/capture.tsx` → NO — capture IS the landing: rewrite `apps/mobile/src/app/index.tsx` as the Capture screen
- Create: `apps/mobile/src/components/bottom-nav.tsx`
- Move current signed-in home content: profile/plan/alias/sign-out go to a new `apps/mobile/src/app/settings.tsx`
- Modify: `apps/mobile/src/app/_layout.tsx` (no structural change needed — stack stays; verify sign-in gating still routes to `/`)
- Run: `cd apps/mobile && pnpm expo install expo-camera expo-image-picker expo-network expo-image expo-crypto`

**Interfaces:**
- Consumes: theme tokens; Task 1 queue module (wired in Task 3 — this task only stores captures via the callback prop described below).
- Produces:
  - `DocumentScanner` interface — **the one native seam** (brief §3):
    ```ts
    export type CapturedImage = { localUri: string; ext: 'jpg' | 'png' }
    export interface DocumentScanner {
      requestPermission(): Promise<boolean>
      pickFromLibrary(): Promise<CapturedImage[]>   // multi-select
    }
    // Camera capture itself renders via <CameraView> on the capture screen;
    // takePicture is exposed through the screen's ref — edge-detect/auto-crop
    // arrives with the VisionKit/MLKit adapter (dev-build follow-up, decision #15).
    export const scanner: DocumentScanner
    ```
  - `<BottomNav active="capture" | "expenses" | "settings" />` — three circular icon buttons per design-system §2 (black active circle, surface inactive), fixed bottom, used by all three top screens.
  - Capture screen behavior: permission priming card (ux-research Pattern 3) on first run → full-bleed `CameraView` → controls row: library import (left), shutter (center, 72px lime-ring black circle), flash toggle (right); thumbnail stack bottom-left with count badge after each shot (batch = accumulation, Pattern 2); a small "Type it in" pill (manual entry, tertiary affordance) top-right → `/manual`.
  - Each shutter press / library pick calls `onCaptured(images: CapturedImage[])` — Task 3 supplies the real implementation; this task wires a placeholder that appends to component state so the thumbnail count works.

**Implementation notes (complete code in the brief-holder's hands):**

`apps/mobile/src/lib/scanner.ts`:
```ts
import * as ImagePicker from 'expo-image-picker'
import { Camera } from 'expo-camera'

export type CapturedImage = { localUri: string; ext: 'jpg' | 'png' }

export interface DocumentScanner {
  requestPermission(): Promise<boolean>
  pickFromLibrary(): Promise<CapturedImage[]>
}

function extFromUri(uri: string): 'jpg' | 'png' {
  return uri.toLowerCase().endsWith('.png') ? 'png' : 'jpg'
}

// V1 implementation: plain camera + library. The VisionKit (iOS) / ML Kit
// (Android) edge-detection adapter replaces this behind the same interface
// once a dev build + device testing exist (decisions.md #15).
export const scanner: DocumentScanner = {
  async requestPermission() {
    const { status } = await Camera.requestCameraPermissionsAsync()
    return status === 'granted'
  },
  async pickFromLibrary() {
    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      quality: 0.8,
    })
    if (res.canceled) return []
    return res.assets.map((a) => ({ localUri: a.uri, ext: extFromUri(a.uri) }))
  },
}
```

Capture screen (`index.tsx`): `CameraView` from `expo-camera` with `ref`; shutter handler `ref.current?.takePictureAsync({ quality: 0.8 })` → `onCaptured([{ localUri: photo.uri, ext: 'jpg' }])`. Permission priming: cream card, title "Point, shoot, done", body "Expense Tally needs the camera to capture receipts.", black-pill "Continue" → `scanner.requestPermission()`; denied state shows a plain-spoken card with a Settings hint and the library-import + manual-entry alternatives still available. Bottom: `<BottomNav active="capture" />`.

`settings.tsx`: the previous home card (plan, forwarding alias, sign out) restyled unchanged + `<BottomNav active="settings" />`.

- [ ] **Verify:** `pnpm --filter mobile typecheck` clean; `npx expo export --platform web` bundles. Report: camera behavior NOT device-tested.
- [ ] **Commit (gated)** — `feat(mobile): capture landing screen, scanner seam, bottom nav`

---

### Task 3: Upload pipeline + offline queue IO shell

**Files:**
- Create: `apps/mobile/src/lib/uploads.ts`
- Modify: `apps/mobile/src/app/index.tsx` (wire `onCaptured` → enqueue + drain; show per-item "Saved ✓ / Waiting for connection" toast line under the thumbnail stack)

**Interfaces:**
- Consumes: core `capture-queue` transitions; `supabase` client; `expo-network`; `expo-crypto` (`randomUUID`); AsyncStorage.
- Produces:
  - `enqueueAndDrain(images: CapturedImage[]): Promise<void>` — called by the capture screen
  - `drainQueue(): Promise<{ uploaded: number; waiting: number }>` — also invoked on app start and on network regain (`Network.addNetworkStateListener`)
  - Queue persisted under AsyncStorage key `et.captureQueue.v1`; **persist BEFORE first network attempt**; item removed only after storage upload AND `receipts` insert both succeed; then fire-and-forget `supabase.functions.invoke('extract-receipt', { body: { source: 'mobile' } })`.
  - Upload details: `supabase.storage.from('receipts').upload(`${uid}/${id}.${ext}`, blob, { contentType })` where blob comes from `fetch(localUri).then(r => r.blob())`; `receipts` insert `{ id, user_id: uid, storage_path, channel: 'photo' }`.
  - Failure of either step → `markFailed` (item stays; retried on next drain). Drain runs items sequentially (FIFO), max one drain loop at a time (module-level lock boolean).

- [ ] **Verify (this task IS verifiable without a device):** temp node script `apps/web/.q-tmp.mjs`: sign in as demo, then exercise the exact upload path `uploads.ts` uses (same path format, same insert payload) with a 1x1 jpg; poll until `extraction_status='done'`. Report the timings. Cleanup: the authenticated client cannot delete receipts rows or storage objects (by design) — hand the fixture receipt id back to the controller, who deletes the row via MCP `execute_sql` and logs the orphaned storage object for the running purge list. Delete the temp script.
- [ ] `pnpm --filter mobile typecheck` + `pnpm --filter @expense-tally/core test` + `npx expo export --platform web` all clean.
- [ ] **Commit (gated)** — `feat(mobile): offline capture queue and upload pipeline`

---

### Task 4: Review & Edit screen + category sheet + merchant rules

**Files:**
- Create: `apps/mobile/src/app/review/[receiptId].tsx`, `apps/mobile/src/components/category-sheet.tsx`, `apps/mobile/src/lib/categories.ts`

**Interfaces:**
- Consumes: `receipts` row (poll every 2s until `extraction_status` is `done`/`failed`, max 30s then treat as still-processing), signed URL via `supabase.storage.from('receipts').createSignedUrl(path, 300)`, core `extractedFieldsSchema`/`CONFIDENCE_THRESHOLD`/`parseAmountToMinor`/`formatMinor`/`normalizeMerchant`/`findMerchantRule`, `categories` + `merchant_rules` tables, `expenseInsertSchema`.
- Produces:
  - Route `/review/[receiptId]` — image on top (expo-image, tap to zoom later), fields in ux-research Pattern 4 order: merchant → total → date → category → collapsed extras (tax, currency, notes, tags, billable). Fields whose extraction confidence < 0.7 (or missing) get the amber treatment: lime-tinted background + dot, `accessibilityHint="Low confidence — please check"`.
  - `lib/categories.ts`: `fetchCategories()` (unarchived, name asc), `recentCategoryIds(limit = 4)` — from the user's last 20 expenses ordered by created_at desc, deduped; `suggestCategory(merchant, rules)` — merchant_rules via core `findMerchantRule`.
  - Category sheet (Pattern 5): bottom sheet with recents chip row → search field → full list → inline "New category" (insert + select). Pre-selected = rule match, else 'Uncategorized'.
  - "Remember category for {merchant}" toggle (default ON when the user changes category away from the suggestion): on save, upsert `merchant_rules` `{ user_id, merchant_normalized: normalizeMerchant(merchant), category_id }` (onConflict `user_id,merchant_normalized`).
  - Save (single black-pill CTA): validate via `expenseInsertSchema` (amount through `parseAmountToMinor`), insert `expenses` `{ origin: 'receipt', receipt_id, needs_review: false, ... }` → success sheet (design-system: lime burst check, "Saved", black "Done") → back to capture. Save failures show inline alert, never lose input.
  - `extraction_status='failed'` state: plain-language explanation from `raw_extraction.error` + all fields editable and empty — the user can still save the expense manually against the image.
- Expenses created here must satisfy the `expenses_origin_consistent` CHECK (`receipt` origin: receipt_id set, transaction_id null).

- [ ] **Verify:** typecheck + export; PLUS a temp node script proving the exact insert payload the screen builds passes both `expenseInsertSchema` and a live insert/rollback? Live insert cannot roll back via anon client — instead validate payload shape against the schema in a vitest-style node assert; live path already covered by Task 3's fixture.
- [ ] **Commit (gated)** — `feat(mobile): receipt review screen with confidence highlighting and category sheet`

---

### Task 5: Manual entry

**Files:**
- Create: `apps/mobile/src/app/manual.tsx`

**Interfaces:**
- Consumes: `parseAmountToMinor`, `expenseInsertSchema`, category sheet (Task 4 component), theme.
- Produces: Route `/manual` — amount-first (ux-research anti-pattern note: numpad style adopted, secondary placement): big amount display + custom numpad grid (design-system pill keys), then merchant (text), date (default today, native date picker via `DateTimePicker`? NO new deps — use three-segment text input or a simple day-adjust stepper: **today / yesterday / pick** where pick reveals a `YYYY-MM-DD` text field validated by the schema), category (sheet), optional notes. Save → insert `expenses` `{ origin: 'manual' }` (both FKs null) → success sheet → back.

- [ ] **Verify:** typecheck + export clean.
- [ ] **Commit (gated)** — `feat(mobile): manual expense entry`

---

### Task 6: Expenses list + detail

**Files:**
- Create: `apps/mobile/src/app/expenses/index.tsx`, `apps/mobile/src/app/expenses/[id].tsx`

**Interfaces:**
- Consumes: `expenses` + `receipts` rows, `formatMinor`, theme, BottomNav; ux-research Flow 2 patterns.
- Produces:
  - `/expenses`: month-total header (sum of current month `amount_minor` in home_currency; foreign-currency expenses listed but totaled separately per decision #2 — render as "+ N in other currencies" line when present). Sections: Today / Yesterday / absolute date (desc). Row: category dot (stable color hash of category name over 8 theme-derived hues) + merchant + category name, right-aligned amount. Badges (Pattern 7): `Needs review` (lime) when `needs_review`; receipts still extracting appear from a second query (receipts where `extraction_status in ('pending','processing')` with no expense yet) as ghost rows "Processing receipt…"; `failed` receipts as tappable rows → their review screen. Pull-to-refresh. Search field filtering merchant client-side (V1 volume is small).
  - `/expenses/[id]`: image (signed URL) if receipt-origin, all fields, edit affordances deferred to web (Phase 3) except category (sheet) and needs_review clear ("Looks right" pill sets needs_review=false).
  - Empty state: friendly card — "No expenses yet. Snap your first receipt." with a black-pill "Open camera" → `/`.

- [ ] **Verify:** typecheck + export; temp node script (demo user) inserting one manual expense via the same payload builder, confirming it appears in the list query's SQL shape (select via anon client), then deleting it (expenses HAS delete grant — verify RLS delete works as the owner). Clean up fully.
- [ ] **Commit (gated)** — `feat(mobile): expenses list with status badges and detail view`

---

### Task 7: Phase 2B verification + wrap-up

- [ ] `pnpm turbo run typecheck test build` — all green.
- [ ] `cd apps/mobile && npx expo export --platform web` — bundles.
- [ ] Grep gate: `grep -ri "plaid\|mindee\|postmark" apps packages --include="*.ts*"` → nothing outside generated types (expect zero).
- [ ] Exit-criteria checklist against the brief: capture→extract→review→categorize→save wired (evidence per task); recently-used categories first (Task 4); offline queue persists before network (Task 3); manual entry (Task 5); reports/approvals still absent.
- [ ] Update `docs/decisions.md` with any new judgment calls made during execution.
- [ ] **Honest gaps to report:** camera capture, offline drain on reconnect, and all touch flows are NOT device-verified (no simulator). This is the standing decision #15 item and blocks calling Phase 2 "demonstrable" until someone runs it on a phone.
- [ ] **Commit (gated)** + summary.

## Deferred (explicitly NOT in this plan)
- VisionKit/ML Kit edge-detection adapter (dev build + device needed) — interface seam ready.
- Web upload channel + inbound email (Phase 3; both just insert `receipts` rows).
- Real vendor extraction (needs MINDEE_API_KEY).
- Expense editing on web, bulk ops, dashboard (Phase 3/4).
