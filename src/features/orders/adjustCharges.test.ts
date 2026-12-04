import { describe, expect, it } from 'vitest'
import { draftCharges } from './adjustCharges'

// items 500.00 + fee 60.00 - discount 10.00 = 550.00 (paise)
const order = { total: 55000, discount: 1000, delivery_fee: 6000 }

describe('draftCharges', () => {
  it('keeps the order as it is when nothing is typed', () => {
    expect(draftCharges(order, '', '')).toEqual({
      ok: true, charges: { delivery_fee: 6000, discount: 1000 }, total: 55000, changed: false,
    })
  })
  it('recomputes the total from the corrected delivery charge', () => {
    expect(draftCharges(order, '80', '')).toMatchObject({ ok: true, total: 57000, changed: true })
    expect(draftCharges(order, '0', '')).toMatchObject({ ok: true, total: 49000, changed: true })
  })
  it('adds a discount and never goes below zero', () => {
    expect(draftCharges(order, '', '25.50')).toMatchObject({ ok: true, total: 53450 })
    expect(draftCharges(order, '0', '500')).toMatchObject({ ok: true, total: 0 })
  })
  it('refuses a discount above the items and unreadable amounts', () => {
    expect(draftCharges(order, '', '500.01').ok).toBe(false)
    expect(draftCharges(order, 'abc', '').ok).toBe(false)
    expect(draftCharges(order, '', '-5').ok).toBe(false)
  })
  it('treats a missing delivery charge as zero', () => {
    expect(draftCharges({ total: 10000, discount: 0 }, '15', '')).toMatchObject({ ok: true, total: 11500 })
  })
})
