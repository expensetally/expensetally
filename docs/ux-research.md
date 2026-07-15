# UX Research — Mobbin Pattern Findings

Per the build brief (§2): we extract **structural and interaction lessons** from mature expense apps, then implement **our own** design. Nothing here is a visual reference — if a screen we build would be recognizable as a competitor's screen with a different logo, it gets redone.

Research is written per-flow, **before** that flow is built.

---

## Flow 1: Capture → Extract → Review → Save
*Researched 2026-07-14, before Phase 2 (capture loop) build.*

Sources examined: Expensify [creating an expense](https://mobbin.com/flows/96eca170-e2c5-41da-be39-bc51510e7837) and [creating an expense using photo](https://mobbin.com/flows/49a113d4-5959-4b6e-ae99-a4a0a0e917c3) (iOS), Brex [adding a receipt](https://mobbin.com/flows/47ce9154-2898-4635-ac62-4fbfd306f65c) (iOS), Splitwise [editing a receipt detail](https://mobbin.com/flows/32960404-ae98-480b-bbd8-ac3792e4ae7c) (iOS), plus category-picker screens from [Monarch](https://mobbin.com/screens/e7be783f-9aa9-46d1-9945-7c5e680d793e), [Mint](https://mobbin.com/screens/ff5e87ea-9c98-407e-9343-5de403d21b36), [YNAB](https://mobbin.com/screens/3637dd8b-a3dd-4d50-80f9-6e6e73e14f8d), and [Revolut](https://mobbin.com/screens/04938c51-b30a-4b6f-ab6e-36f2dfb01307).

### Pattern 1 — Extraction never blocks the user

Expensify's photo flow saves the expense **immediately** after capture; scanning fills fields in asynchronously. When extraction fails, the failure is visible and actionable in the expense list: an orange indicator with "Review required — receipt scanning failed, enter details manually," and per-field states like "Missing amount."

**Lesson:** latency is communicated through *state on the record*, not through a spinner the user must wait out. The receipt is safe the instant the shutter fires; everything after that is refinement.

**Our implementation:**
- Interactive single capture: shutter → optimistic upload → review screen appears when extraction returns (typically seconds). The user can leave at any point; the expense lands in the list marked *needs review*.
- Batch, email, and offline captures never show a review screen at capture time — they create expenses directly, flagged *needs review* when any field is low-confidence.
- Failed extraction = a visible, explained state on the expense, never a lost capture.

### Pattern 2 — Camera chrome: three controls, no more

Both Expensify and Brex reduce the capture screen to gallery-import (left), shutter (center), flash (right), full-bleed viewfinder. Brex adds the batch pattern: the shutter accumulates captures and a **"Done" control carries a count badge** (e.g. ①), so batch mode isn't a separate mode — it's just pressing the shutter more than once.

**Lesson:** batch capture as accumulation, not a mode switch. Count badge communicates queue state at a glance.

**Our implementation:** Capture is the app's **landing screen** (unlike Expensify, where capture hides behind a chat-style inbox and a + FAB — see anti-patterns). Controls: gallery import, shutter, flash, plus a thumbnail stack with count that navigates to review. Edge-detection/auto-crop runs live via the native `DocumentScanner`.

### Pattern 3 — Permission priming before the OS dialog

Expensify shows a friendly illustrated explainer ("camera access is required to take pictures of receipts") with a single Continue button *before* triggering the iOS permission dialog.

**Our implementation:** same structure — one priming screen in our own voice and visual style, shown once, before the OS prompt. Since Capture is our landing screen, this doubles as first-run onboarding.

### Pattern 4 — Review screen: image on top, few rows, one CTA

Expensify's confirm screen: receipt image preview on top, a short list of tappable rows below, one full-width primary button. Brex's detail view marks absent required fields explicitly in red ("Missing"). Splitwise demonstrates line-item interaction (tap item rows on the receipt) — relevant later, not for V1's fast path.

**Lesson:** the review screen is a *confirmation*, not a form. The eye goes: image → fields that need attention → save.

**Our implementation:**
- Order: merchant → total → date → category → (collapsed: tax, currency, line items, notes/tags/billable).
- Low-confidence fields get an amber highlight + dot so attention lands exactly where checking is needed — Brex's "Missing" in red reads as policy enforcement; ours is a *assist*, so amber, not red.
- Single CTA: Save. No workspace, no report assignment, no submit-to anything.

### Pattern 5 — Category picker: suggestions before taxonomy

Mint puts a "Top recommendations" section above "Other expenses." Monarch is a searchable grouped list. Revolut uses one-tap chips. YNAB opens search-focused with inline "New Category."

**Lesson:** the full taxonomy is the fallback, not the front door. One tap should cover the common case.

**Our implementation:** bottom sheet with (1) a chip row of recent/frequent categories — one tap picks and closes; (2) search field; (3) grouped full list; (4) inline "new category." The auto-categorized value is pre-selected, so the picker only opens on disagreement.

### Anti-patterns (deliberate divergence)

- **Capture behind an inbox.** Expensify lands on a chat-style inbox; capture is 2–3 taps deep behind a + FAB and a Manual/Scan/Distance tab switch. For an audience of one, capture *is* the app — it's our landing screen, zero taps deep.
- **Team concepts leaking into capture.** Expensify's confirm screen carries "Submits to Alex Smith's Workspace" and a Report row. Nothing on our review screen references anyone but the user.
- **Numpad-first manual entry** (Expensify's big "$0" numpad) is a nice touch we adopt for Manual Entry, but manual entry stays secondary to camera — a small affordance on the capture screen, not a tab of equal weight.

---

*Next research blocks (written before their build phases): expense list density & filtering; bank-linking trust cues (Phase 2/3); dashboard composition (Phase 3/4); reports assembly (Phase 4).*
