import type { Database } from './database.types'

export type Tables<T extends keyof Database['public']['Tables']> =
  Database['public']['Tables'][T]['Row']

export type UserProfile = Tables<'users'>
export type Category = Tables<'categories'>
export type Receipt = Tables<'receipts'>
export type Transaction = Tables<'transactions'>
export type Expense = Tables<'expenses'>
export type MatchProposal = Tables<'match_proposals'>
export type Budget = Tables<'budgets'>
export type Report = Tables<'reports'>
export type BankConnection = Tables<'bank_connections'>
export type SyncRecord = Tables<'sync_records'>
export type { Database }
