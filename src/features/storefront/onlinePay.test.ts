import { describe, expect, it } from 'vitest'
import { paymentOptions } from './checkout/validate'
import { StorefrontShopSchema as StoreShop } from './contract'
import { EXAMPLE_SHOP } from './contract.fixtures'
import { isWaitingForOnlinePayment, paymentView } from './track/paymentView'

type O = Parameters<typeof paymentView>[0]
const online = { method: 'online', upi_id: null, payee_name: null } as const
const order: O = { status: 'new', confirmation_status: 'confirmed', payment_status: 'pending', payment_claim_status: 'none', claim_count: 0, payment: online }

describe('online payment in the storefront contract', () => {
  it('a shop without a gateway has no pay_online key and still parses; one with a gateway carries true', () => {
    expect(StoreShop.parse({ ...EXAMPLE_SHOP }).pay_online).toBeUndefined()
    expect(StoreShop.parse({ ...EXAMPLE_SHOP, pay_online: true }).pay_online).toBe(true)
  })
  it('checkout offers "online" first, only when the shop says so', () => {
    const shop = StoreShop.parse({ ...EXAMPLE_SHOP })
    expect(paymentOptions(shop)).toEqual(['upi', 'cod'])
    expect(paymentOptions({ ...shop, pay_online: true })).toEqual(['online', 'upi', 'cod'])
  })
})

describe('paymentView for an online order', () => {
  it('shows pay-online while unpaid, and the order page polls quickly meanwhile', () => {
    expect(paymentView(order)).toBe('online')
    expect(isWaitingForOnlinePayment(order)).toBe(true)
  })
  it('flips to paid by itself and stops polling quickly', () => {
    const paid = { ...order, payment_status: 'paid' as const }
    expect(paymentView(paid)).toBe('paid')
    expect(isWaitingForOnlinePayment(paid)).toBe(false)
  })
  it('shows nothing for a cancelled order, and no fast polling for UPI or before data arrives', () => {
    expect(paymentView({ ...order, status: 'cancelled' })).toBe('none')
    expect(isWaitingForOnlinePayment(undefined)).toBe(false)
    expect(isWaitingForOnlinePayment({ ...order, payment: { method: 'upi', upi_id: 'a@b', payee_name: 'S' } })).toBe(false)
  })
})
