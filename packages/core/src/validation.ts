import { z } from 'zod'

const currencyCode = z
  .string()
  .length(3)
  .regex(/^[A-Za-z]{3}$/)
  .transform((s) => s.toUpperCase())

const isoDate = z.string().date()
const minorUnits = z.bigint()

export const expenseInsertSchema = z.object({
  merchant: z.string().trim().min(1).max(200),
  amount_minor: minorUnits,
  currency: currencyCode,
  tax_minor: minorUnits.nullish(),
  spent_on: isoDate,
  origin: z.enum(['receipt', 'transaction', 'matched', 'manual']),
  category_id: z.string().uuid().nullish(),
  notes: z.string().max(2000).nullish(),
  tags: z.array(z.string().trim().min(1).max(50)).max(20).default([]),
  billable: z.boolean().default(false),
  reimbursable: z.boolean().default(false),
})
export type ExpenseInsertInput = z.infer<typeof expenseInsertSchema>

export const categoryInsertSchema = z.object({
  name: z.string().trim().min(1).max(80),
  qbo_account_ref: z.string().max(120).nullish(),
})
export type CategoryInsertInput = z.infer<typeof categoryInsertSchema>

export const budgetInsertSchema = z.object({
  category_id: z.string().uuid().nullish(),
  amount_minor: minorUnits.refine((v) => v > 0n, 'budget must be positive'),
  currency: currencyCode,
  period: z.literal('monthly').default('monthly'),
  alert_threshold_pct: z.number().int().min(1).max(100).default(80),
})
export type BudgetInsertInput = z.infer<typeof budgetInsertSchema>
