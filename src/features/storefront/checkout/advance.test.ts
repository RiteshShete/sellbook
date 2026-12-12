import { describe, expect, it } from 'vitest'
import { advanceFor } from './advance'

// The same cases as supabase/tests/database/cod_advance.sql, in paise.
describe('advanceFor', () => {
  it.each([
    [10000, 25, 2500],
    [10100, 25, 2600],
    [9900, 10, 1000],
    [25000, 0, 0],
    [100, 90, 100],
    [0, 50, 0],
    [50, 90, 50],
  ])('total %i paise at %i%% -> %i paise', (total, percent, want) => {
    expect(advanceFor(total, percent)).toBe(want)
  })
})
