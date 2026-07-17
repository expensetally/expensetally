/**
 * categories.ts — Data helpers for the category sheet and review screen.
 *
 * Exports:
 *   fetchCategories()       — all unarchived categories, name asc
 *   recentCategoryIds()     — deduped ids from last 20 expenses
 *   suggestCategory()       — merchant_rules lookup via core findMerchantRule
 */

import { findMerchantRule } from '@expense-tally/core'
import type { Category } from '@expense-tally/core'
import { supabase } from './supabase'

/** Fetch all unarchived categories for the signed-in user, ordered by name. */
export async function fetchCategories(): Promise<Category[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('categories')
    .select('*')
    .eq('user_id', user.id)
    .is('archived_at', null)
    .order('name', { ascending: true })

  if (error) {
    console.warn('[categories] fetchCategories error:', error.message)
    return []
  }
  return data ?? []
}

/**
 * recentCategoryIds — deduped category_ids from the user's last 20 expenses,
 * preserving recency order. Returns up to `limit` ids (default 4).
 */
export async function recentCategoryIds(limit = 4): Promise<string[]> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return []

  const { data, error } = await supabase
    .from('expenses')
    .select('category_id')
    .eq('user_id', user.id)
    .not('category_id', 'is', null)
    .order('created_at', { ascending: false })
    .limit(20)

  if (error) {
    console.warn('[categories] recentCategoryIds error:', error.message)
    return []
  }

  const seen = new Set<string>()
  const result: string[] = []
  for (const row of data ?? []) {
    if (row.category_id && !seen.has(row.category_id)) {
      seen.add(row.category_id)
      result.push(row.category_id)
      if (result.length >= limit) break
    }
  }
  return result
}

/**
 * suggestCategory — returns the category_id from merchant_rules that matches
 * the given merchant, or null if none.
 */
export function suggestCategory(
  merchant: string,
  rules: Array<{ merchant_normalized: string; category_id: string }>
): string | null {
  return findMerchantRule(rules, merchant)
}
