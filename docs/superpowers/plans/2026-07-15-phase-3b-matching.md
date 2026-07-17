# Phase 3B: Matching Engine + Duplicate Detection Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development. Checkbox (`- [ ]`) steps.

**Goal:** Pure, thoroughly-tested scoring that pairs a transaction with a receipt-origin expense (amount + merchant + date proximity → 0..1 confidence), classifies each candidate as auto-merge / propose / ignore, and reuses the same scorer for receipt-vs-receipt duplicate detection at a stricter threshold. 3C consumes this at transaction-import time; this phase ships the engine + its tests only.

**Architecture:** Two pure `packages/core` modules — `similarity.ts` (merchant string similarity) and `matching.ts` (composite score + thresholds + classification + duplicate scoring). No DB, no I/O, no dates-from-now. Fully unit-tested against synthetic pairs. The runtime wiring (create `match_proposals`, auto-merge into `expenses`, unmatch, confirm UI) is Phase 3C.

**Tech Stack:** `@expense-tally/core` (vitest), reusing `normalizeMerchant` from `merchants.ts`.

## Global Constraints
- **🚫 NO GIT COMMITS without explicit user permission.**
- Pure functions only — no `Date.now()`, no I/O. Dates passed as ISO `YYYY-MM-DD` strings; amounts as bigint minor units + currency.
- Money compared as bigint; never float for amounts (a ratio for scoring may use Number of the *difference*, which is bounded and safe).
- Verification = vitest + `pnpm --filter @expense-tally/core typecheck`. No device, no E2E (no runtime yet).
- Thresholds are named constants, tunable, exported, and documented — 3C imports them.
- This is the matching *engine* only. Do NOT create proposals, mutate expenses, or add UI here (3C). Do NOT add provider names.

---

### Task 1: Merchant string similarity (TDD)

**Files:** Create `packages/core/src/similarity.ts`, `packages/core/src/similarity.test.ts`; modify `index.ts`.

**Interfaces:**
- Produces: `diceSimilarity(a: string, b: string): number` — Sørensen–Dice coefficient over character bigrams, 0..1; `merchantSimilarity(a: string, b: string): number` — normalizes both via `normalizeMerchant` (from `./merchants`) then `diceSimilarity`; identical normalized strings → 1, empty/empty → 1, one-empty → 0.

- [ ] **Step 1: Failing tests** — `diceSimilarity('night','nacht')` ~0.25; identical strings → 1; disjoint → 0; single-char strings handled (no NaN). `merchantSimilarity('STARBUCKS #123','Starbucks')` → 1 (both normalize to 'starbucks'); `merchantSimilarity('SQ *BLUE BOTTLE','Blue Bottle Coffee')` high (>0.6); `merchantSimilarity('Delta','Starbucks')` low (<0.3); empty handling.
- [ ] **Step 2: RED** — `pnpm --filter @expense-tally/core test -- similarity`.
- [ ] **Step 3: Implement.** Bigram set Dice: `2*|A∩B| / (|A|+|B|)` over the multiset of adjacent character bigrams (guard len<2: treat the single char as one gram; equal single chars → 1, else 0). `merchantSimilarity` normalizes first; if both normalize to '' → 1; if exactly one is '' → 0.
- [ ] **Step 4: GREEN** — full core suite + typecheck green.
- [ ] **Step 5: Commit (gated)** — `feat(core): merchant string similarity (Dice bigrams)`

---

### Task 2: Matching scorer, thresholds, classification, duplicates (TDD)

**Files:** Create `packages/core/src/matching.ts`, `packages/core/src/matching.test.ts`; modify `index.ts`.

**Interfaces:**
- Consumes: `merchantSimilarity` (Task 1), `daysBetween` (add a tiny pure ISO-date diff helper here or in a dates util).
- Produces:
  - `type Matchable = { merchant: string; amountMinor: bigint; currency: string; date: string }` (date = ISO)
  - `matchScore(a: Matchable, b: Matchable): number` — 0..1 weighted composite:
    - amount: same currency required (different currency ⇒ amount component 0); `amountScore = 1 - min(1, |a-b| / max(a,b))` using bigint diff → Number only on the bounded ratio; exact ⇒ 1
    - merchant: `merchantSimilarity`
    - date: `dateScore` from `|daysBetween|`: 0 days →1, ≤3 →0.8, ≤7 →0.5, ≤14 →0.2, else 0
    - weights: amount 0.5, merchant 0.3, date 0.2 (exported `MATCH_WEIGHTS`); if currencies differ, whole score is 0 (can't be the same purchase)
  - `AUTO_MATCH_THRESHOLD = 0.85`, `PROPOSE_THRESHOLD = 0.55`, `DUPLICATE_THRESHOLD = 0.9` (exported, documented)
  - `classifyMatch(score: number): 'auto' | 'propose' | 'none'` — ≥auto → auto; ≥propose → propose; else none
  - `bestMatches(target: Matchable, candidates: Array<{ id: string } & Matchable>): Array<{ id: string; score: number; classification: 'auto'|'propose'|'none' }>` — scored desc, `none` filtered out
  - `duplicateCandidates(target: { id: string } & Matchable, others: Array<{ id: string } & Matchable>): Array<{ id: string; score: number }>` — same scorer, keep score ≥ DUPLICATE_THRESHOLD (never auto-delete — flag only; 3C surfaces)

- [ ] **Step 1: Failing tests** — exact same purchase (same amount/currency, merchant 'STARBUCKS #4' vs 'Starbucks', same day) → score ≥0.85 → 'auto'; tip variance ($20.00 receipt vs $23.00 card, same merchant, +1 day) → 'propose' not 'auto'; different currency same numbers → 0 → 'none'; far date (30 days) drops below propose; `bestMatches` sorts desc and drops none; `duplicateCandidates` keeps only ≥0.9 and excludes the target itself by id; boundary at each threshold.
- [ ] **Step 2: RED** → **Step 3: Implement** (bigint amount diff: `const d = a>b? a-b : b-a; const denom = a>b? a : b; amountScore = denom===0n?1: 1 - Math.min(1, Number(d)/Number(denom))` — safe since ratio ∈[0,1]) → **Step 4: GREEN** (full suite + typecheck).
- [ ] **Step 5: Commit (gated)** — `feat(core): matching scorer, thresholds, classification, duplicate detection`

---

### Task 3: Verify + wrap-up
- [ ] `pnpm turbo run typecheck test build` green; grep confirms no provider-name leaks; matching/similarity exported from core index.
- [ ] Update decisions.md with the chosen weights + thresholds (tunable in 3C after real-data calibration). Commit (gated) + summary.

## Deferred (NOT in 3B — these are 3C)
- Running the matcher on transaction import; creating `match_proposals`; auto-merge into `expenses` (`origin='matched'`); unmatch; the confirm-match UI; duplicate-review UI. Thresholds will be re-calibrated against real sandbox data in 3C.
