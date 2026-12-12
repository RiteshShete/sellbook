import type { CustomerOrder } from '../types'
import { orderEnding } from './timeline'

/**
 * What the customer's payment area shows (STOREFRONT_PLAN 11.1):
 * none = nothing to show, paid = confirmed, cod = pay when it arrives, waiting = said they paid, the shop is checking,
 * pay = pay now, rejected = the shop did not see it (try again), limit = three claims used (message the shop).
 */
export type PaymentView = 'none' | 'paid' | 'cod' | 'waiting' | 'pay' | 'online' | 'rejected' | 'limit'

export const MAX_CLAIMS = 3

type PaymentOrder = Pick<CustomerOrder, 'status' | 'confirmation_status' | 'payment_status' | 'payment_claim_status' | 'claim_count' | 'payment'>

/** Pay on delivery with an advance the owner has not verified yet: it is paid by UPI first, like a UPI order. */
export function advanceOpen(o: Pick<CustomerOrder, 'payment'>): boolean {
  return o.payment.method === 'cod' && (o.payment.advance_due ?? 0) > 0 && !o.payment.advance_paid
}

/** What the customer pays now (paise): the advance while it is open, else the whole total. */
export function payNowAmount(o: Pick<CustomerOrder, 'payment' | 'total'>): number {
  return advanceOpen(o) ? (o.payment.advance_due ?? o.total) : o.total
}

/** What is still to pay on delivery once a verified advance is taken off. */
export function codBalance(o: Pick<CustomerOrder, 'payment' | 'total'>): number {
  return o.payment.advance_paid ? o.total - (o.payment.advance_due ?? 0) : o.total
}

export function paymentView(o: PaymentOrder): PaymentView {
  if (orderEnding(o) !== null) return 'none'
  if (o.payment_status === 'paid') return 'paid'
  if (o.payment.method === 'cod' && !advanceOpen(o)) return 'cod'
  if (o.payment.method === 'online') return 'online' // paid by the gateway: the shop's confirmation arrives by itself
  if (o.payment_claim_status === 'claimed') return 'waiting'
  if (o.payment.upi_id === null) return advanceOpen(o) ? 'cod' : 'none' // the server only sends UPI details while the order is an unpaid UPI order
  if (o.claim_count >= MAX_CLAIMS) return 'limit'
  return o.payment_claim_status === 'rejected' ? 'rejected' : 'pay'
}

/** True while an online order is unpaid and still open: the order page then checks every few seconds. */
export function isWaitingForOnlinePayment(o: PaymentOrder | undefined): boolean {
  return o !== undefined && paymentView(o) === 'online'
}
