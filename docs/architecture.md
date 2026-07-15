# Expense Tally — Architecture

*Approved baseline, 2026-07-14. Companion docs: [decisions.md](decisions.md), [ux-research.md](ux-research.md).*

## 1. System shape

```
apps/mobile (Expo RN + TS)  ─┐
                             ├── packages/core (types, zod validation, API client,
apps/web (Next.js + TS)     ─┘    matching scorer, money math, plan rules)
                                        │
                              Supabase (Postgres + Auth + Storage + Edge Functions)
                                        │
              ┌─────────────────────────┼──────────────────────────┐
        BankProvider            ExtractionProvider          AccountingConnector
        (Plaid adapter)         (vendor adapter)            (QBO adapter)
                                        │
                               InboundMailAdapter
                               (mail webhook adapter)
```

- Monorepo: pnpm workspaces + Turborepo.
- Types generated from the live schema (`supabase gen types typescript`) into `packages/core` — never hand-maintained.
- **No vendor name appears outside its adapter module** (banking, extraction, mail, accounting). Domain language is provider-neutral everywhere else.
- The one permitted platform seam on mobile: `DocumentScanner` (VisionKit / ML Kit). Zero other iOS-only code paths.

## 2. Schema

Conventions: `id uuid PK default gen_random_uuid()`; `user_id uuid references auth.users on delete cascade`; `created_at`/`updated_at timestamptz` in UTC; **RLS enabled on every table, owner-only policies**; money as `bigint` minor units (`*_minor`) + `char(3)` currency — never floats.

| Table | Key columns beyond conventions |
|---|---|
| `users` | Profile row keyed to `auth.users.id`. `plan` (`free`\|`premium`), `home_currency`, `inbound_alias` (random unguessable slug, unique). |
| `sender_addresses` | `email`, `verified_at` — extra addresses trusted for inbound forwarding. Signup email implicitly trusted. |
| `inbound_emails` | `alias`, `from_address`, `subject`, `raw_ref` (storage path to raw MIME), `status` (`processed`\|`quarantined`\|`bounced`\|`failed`), `failure_reason`, `receipt_ids uuid[]`. Every inbound email gets a row: expense or visible, explained failure. |
| `receipts` | `storage_path`, `channel` (`photo`\|`email`\|`upload`), `inbound_email_id` FK null, `extraction_status` (`pending`\|`processing`\|`done`\|`failed`), `extraction_provider`, `raw_extraction jsonb` (kept permanently), `extracted jsonb` (fields as `{value, confidence}`). |
| `transactions` | `bank_connection_id` FK, `provider_transaction_id` (unique per connection → idempotent import), `amount_minor`, `currency`, `merchant_name`, `description`, `posted_on date`, `pending bool`, `raw jsonb`. |
| `expenses` | `receipt_id` FK null, `transaction_id` FK null, `origin` (`receipt`\|`transaction`\|`matched`\|`manual`), `merchant`, `amount_minor`, `currency`, `tax_minor` null, `spent_on date`, `category_id` FK, `notes`, `tags text[]`, `billable bool`, `reimbursable bool`, `needs_review bool`, `match_confidence` null, `matched_at` null. CHECK constraint keeps `origin` consistent with FK presence. |
| `match_proposals` | `expense_id`, `transaction_id`, `kind` (`match`\|`duplicate`), `score`, `status` (`proposed`\|`accepted`\|`rejected`), `auto bool`, `resolved_at`. Auto-merges log through here too → single merge/undo history. |
| `categories` | `name`, `qbo_account_ref` null, `archived_at` null. Seeded per user, QBO-chart-aligned defaults. |
| `merchant_rules` | `merchant_normalized`, `category_id`, `times_applied`, `last_applied_at`. |
| `budgets` | `category_id` null (null = overall), `amount_minor`, `currency`, `period` (`monthly` only in V1), `alert_threshold_pct`. |
| `reports` | `name`, `date_from`, `date_to`. **No status column. No approver column. Ever, in V1.** |
| `report_expenses` | `report_id`, `expense_id` (join). |
| `bank_connections` | `provider` (`plaid`), `provider_item_id`, `access_token` (Supabase Vault; never client-readable), `institution_name`, `status` (`active`\|`error`\|`pending_removal`\|`removed`), `last_synced_at`, `removed_at`, `removal_reason` (`user_disconnect`\|`downgrade`\|`account_deletion`\|`inactivity`\|`reconciliation`). |
| `bank_connection_events` | Append-only: `connection_id`, `event` (`created`\|`sync`\|`teardown_requested`\|`teardown_confirmed`\|`teardown_failed`), `detail jsonb`. |
| `sync_records` | `expense_id`, `connector` (`qbo`), `status` (`pending`\|`synced`\|`failed`), `attempts`, `last_error`, `external_id`, `synced_at`. |

Receipt images and raw email MIME live in Supabase Storage (private buckets, signed URLs, originals retained permanently).

## 3. Provider interfaces (`packages/core`)

```ts
interface BankProvider {
  createLinkSession(userId: string): Promise<LinkSession>
  exchangePublicToken(token: string): Promise<Connection>
  fetchTransactions(connectionId: string, since: Date): Promise<ProviderTransaction[]>
  removeConnection(connectionId: string): Promise<void>   // idempotent; MUST de-provision at provider
  getConnectionStatus(connectionId: string): Promise<ConnectionStatus>
}

interface ExtractionProvider {
  extract(file: StorageRef, mime: string): Promise<{
    fields: ExtractedFields   // merchant, date, totalMinor, taxMinor, currency, lineItems — each {value, confidence}
    raw: unknown              // persisted verbatim to receipts.raw_extraction
  }>
}

interface InboundMailAdapter {
  parse(req: Request): Promise<{
    alias: string; from: string; subject: string
    attachments: Array<{ filename: string; mime: string; bytes: Uint8Array }>  // incl. inline images
    htmlBody?: string          // HTML-only receipts rendered to image downstream
  }>
}

interface AccountingConnector {
  pushExpense(expense: Expense, receiptImage?: StorageRef): Promise<{ externalId: string }>
  getAccountList(): Promise<AccountRef[]>   // category-mapping UI
}

interface DocumentScanner {   // apps/mobile — the ONE native seam
  scan(opts: { batch: boolean }): Promise<CapturedImage[]>
}
```

V1 adapters: Plaid (sandbox until launch — trial cap is a lifetime limit), Mindee (extraction, piloted against a second vendor before Phase 2 exit), Postmark inbound (pending domain confirmation), QuickBooks Online.

## 4. Job flows

**Queue:** Supabase Queues (pgmq) + `pg_cron`; Edge Functions as workers.

### Extraction (all channels converge)
1. Channel handler stores the original in Storage and creates `receipts` row (`pending`) — photo upload, mail webhook, or file upload. **Never blocks UI**; mobile keeps a persisted local queue for offline capture and drains it on connectivity.
2. Worker claims job → `processing` → calls `ExtractionProvider` → writes `raw_extraction` + `extracted` → `done`/`failed`.
3. Interactive capture: review screen shows extracted fields, low-confidence highlighted; save creates the expense. Email/batch: expense auto-created, `needs_review` set when any field is low-confidence (see decisions.md #5).
4. Auto-categorization: `merchant_rules` lookup first, then model suggestion; recently-used categories surfaced first in the picker.

### Inbound email
Webhook → `InboundMailAdapter.parse` → resolve alias → validate sender against signup email + `sender_addresses`; unknown sender ⇒ `quarantined` (user can release in Settings), never silently accepted or dropped → extract attachments/inline images; HTML-only body rendered to image; zero attachments and no renderable body ⇒ bounce with explanation → enqueue the same extraction job as photo capture. Every email ends as an expense or a visible, explained failure row.

### Bank feed & matching
- Import: scheduled per plan (free: daily; premium: on-demand/frequent) + provider webhooks. Idempotent on `provider_transaction_id`.
- Matching at import time (see decisions.md #1): score each new transaction against unmatched receipt-origin expenses (amount + merchant similarity + date proximity). High confidence ⇒ attach to the existing expense (`origin='matched'`, auto-accepted proposal logged, undo available). Ambiguous ⇒ create transaction-origin expense + `match_proposal` for user confirmation. Never silently guess. Symmetric re-run when a new receipt is saved. Unmatch ⇒ detach transaction into its own expense.
- Duplicate detection (Phase 3 stretch): same scorer, receipt-vs-receipt, different threshold, `kind='duplicate'`. Flag only; never auto-delete.

### Connection teardown (the money leak — §6 of the brief)
- One idempotent `teardownConnection()`: provider `removeConnection` → mark row `removed` + reason → append `bank_connection_events`.
- Triggered by: user disconnect, plan downgrade, account deletion, inactivity threshold (config).
- **Reconciliation job** (pg_cron, daily): diffs provider items against live rows; tears down orphans, dormant connections, and rows inconsistent with plan state. No connection lives at the provider without a live row justifying it.

### Accounting sync
Premium: worker pushes saved expenses + receipt image via `AccountingConnector`; `sync_records` tracks state; failed syncs retried with backoff (pg_cron sweep). Free: CSV export always available.

## 5. Plan enforcement (server-side only)

- DB triggers: free ⇒ max one active `bank_connections` row, one budget. Insert blocked at the database.
- Edge Functions gate refresh frequency and QBO auto-sync by `users.plan`.
- Downgrade handler tears down excess connections (per §4 teardown).
- Client mirrors plan state for UX only; it is never the enforcement point.

## 6. Cross-cutting

- **Security:** RLS everywhere; secrets in env vars only; bank credentials never touch our servers (provider Link UI); Vault for provider tokens; signed URLs for images; SOC 2 posture from day one.
- **Observability:** Sentry (error monitoring) + product analytics from day one; every external integration gets webhook handling, retries, reconnect UX, and monitoring.
- **Testing (required):** matching engine + duplicate thresholds, money math, plan-limit enforcement, connection teardown, inbound email parsing.
- **Cost:** free-tier infra; serverless per-receipt extraction; any new paid dependency gets flagged before adoption.
