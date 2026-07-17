/**
 * review.ts — Pure helper for building an expenses insert payload from the
 * review-screen form state. Keeps the DB logic out of the UI component and
 * makes the payload shape type-checkable without a live DB.
 *
 * The `buildExpenseFromReview` function:
 *   1. Parses the raw amount string to bigint minor units via parseAmountToMinor
 *   2. Parses tax string if provided
 *   3. Validates the whole payload through expenseInsertSchema
 *   4. Returns the validated payload cast to the DB Insert type
 *
 * Throws a ZodError (from expenseInsertSchema.parse) or MoneyParseError on
 * bad input — callers should catch and surface these to the user.
 */

import {
  parseAmountToMinor,
  expenseInsertSchema,
} from '@expense-tally/core'
import type { ExpenseInsertInput } from '@expense-tally/core'

export interface ReviewFormValues {
  merchant: string
  amountRaw: string
  currency: string
  taxRaw: string
  spentOn: string          // YYYY-MM-DD
  categoryId: string | null
  notes: string
  tags: string[]
  billable: boolean
  reimbursable: boolean
  receiptId: string
}

/**
 * Build and validate a validated expense insert payload.
 *
 * Returns an ExpenseInsertInput (zod-validated) that is ready to be sent to
 * supabase — with amount_minor as a bigint, origin 'receipt', receipt_id set,
 * transaction_id null (satisfying the DB CHECK constraint).
 *
 * The returned object also carries `receipt_id`, `needs_review`, `user_id`
 * fields that are attached by the review screen itself before insert; they
 * are NOT part of expenseInsertSchema but are added in the screen after this
 * function validates the core fields.
 */
export function buildExpenseFromReview(
  values: ReviewFormValues
): ExpenseInsertInput & { receipt_id: string; needs_review: false } {
  const amount_minor = parseAmountToMinor(values.amountRaw, values.currency)
  const tax_minor =
    values.taxRaw.trim()
      ? parseAmountToMinor(values.taxRaw.trim(), values.currency)
      : undefined

  const raw = {
    merchant: values.merchant,
    amount_minor,
    currency: values.currency,
    tax_minor: tax_minor ?? null,
    spent_on: values.spentOn,
    origin: 'receipt' as const,
    category_id: values.categoryId ?? null,
    notes: values.notes.trim() || null,
    tags: values.tags,
    billable: values.billable,
    reimbursable: values.reimbursable,
  }

  // Validate core expense fields — throws ZodError on failure
  const validated = expenseInsertSchema.parse(raw)

  return {
    ...validated,
    receipt_id: values.receiptId,
    needs_review: false as const,
  }
}
