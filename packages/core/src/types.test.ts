import { describe, it, expectTypeOf } from 'vitest'
import type { Expense, Category, UserProfile } from './types'

describe('generated type aliases', () => {
  it('expense rows carry the schema shape', () => {
    expectTypeOf<Expense['amount_minor']>().toEqualTypeOf<number>()
    expectTypeOf<Expense['origin']>().toEqualTypeOf<string>()
    expectTypeOf<Expense['tags']>().toEqualTypeOf<string[]>()
    expectTypeOf<Category['name']>().toEqualTypeOf<string>()
    expectTypeOf<UserProfile['plan']>().toEqualTypeOf<string>()
  })
})
