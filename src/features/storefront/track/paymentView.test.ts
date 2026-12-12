import { describe, expect, it } from 'vitest'
import { codBalance, paymentView, payNowAmount } from './paymentView'

type O = Parameters<typeof paymentView>[0]
const upi = { method: 'upi', upi_id: 'shop@upi', payee_name: 'Shop' } as const
const base: O = { status: 'new', confirmation_status: 'pending', payment_status: 'pending', payment_claim_status: 'none', claim_count: 0, payment: upi }
const view = (over: Partial<O>) => paymentView({ ...base, ...over })

describe('paymentView', () => {
  it('an unpaid UPI order shows how to pay (before the shop has even confirmed it)', () => {
    expect(view({})).toBe('pay')
  })
  it('after "I have paid" the customer waits for the shop', () => {
    expect(view({ payment_claim_status: 'claimed', claim_count: 1 })).toBe('waiting')
  })
  it('a verified payment is confirmed', () => {
    expect(view({ payment_status: 'paid', payment_claim_status: 'verified', payment: { method: 'upi', upi_id: null, payee_name: null } })).toBe('paid')
  })
  it('a rejected claim can be tried again, up to three claims', () => {
    expect(view({ payment_claim_status: 'rejected', claim_count: 1 })).toBe('rejected')
    expect(view({ payment_claim_status: 'rejected', claim_count: 3 })).toBe('limit')
    expect(view({ claim_count: 3 })).toBe('limit')
  })
  it('pay on delivery shows the amount to hand over, and paid wins once the shop marks it', () => {
    const cod = { method: 'cod', upi_id: null, payee_name: null } as const
    expect(view({ payment: cod })).toBe('cod')
    expect(view({ payment: cod, payment_status: 'paid' })).toBe('paid')
  })
  it('pay on delivery with an open advance is paid by UPI first, then shows the balance', () => {
    const adv = { method: 'cod', upi_id: 'shop@upi', payee_name: 'Shop', advance_due: 2500, advance_paid: false } as const
    expect(view({ payment: adv })).toBe('pay')
    expect(view({ payment: adv, payment_claim_status: 'claimed', claim_count: 1 })).toBe('waiting')
    expect(view({ payment: adv, payment_claim_status: 'rejected', claim_count: 1 })).toBe('rejected')
    expect(view({ payment: { ...adv, upi_id: null, payee_name: null } })).toBe('cod')
    const done = { ...adv, upi_id: null, payee_name: null, advance_paid: true } as const
    expect(view({ payment: done, payment_claim_status: 'verified' })).toBe('cod')
    expect(payNowAmount({ payment: adv, total: 10000 })).toBe(2500)
    expect(payNowAmount({ payment: done, total: 10000 })).toBe(10000)
    expect(codBalance({ payment: done, total: 10000 })).toBe(7500)
    expect(codBalance({ payment: adv, total: 10000 })).toBe(10000)
  })
  it('a declined or cancelled order shows no payment area', () => {
    expect(view({ status: 'cancelled', confirmation_status: 'declined' })).toBe('none')
    expect(view({ status: 'cancelled' })).toBe('none')
  })
  it('shows nothing if the server sent no UPI details for an unpaid UPI order', () => {
    expect(view({ payment: { method: 'upi', upi_id: null, payee_name: null } })).toBe('none')
  })
})
