import type { OrderToPay, ProviderStatus } from './types.ts'

export type Decision = { ok: true; txnId: string; paidAt: string } | { ok: false; reason: string }

/** A provider timestamp may be at most this far in the future (clock skew) and this far in the past (a stale reply). */
const SKEW_MS = 5 * 60 * 1000
const MAX_AGE_MS = 24 * 60 * 60 * 1000

/**
 * Whether the provider's own status justifies marking the order paid. Everything must match: the reference we sent, the
 * state, INR, the amount in paise, a transaction id and a plausible provider timestamp. The database checks again.
 */
export function decideConfirmation(order: OrderToPay, orderRef: string, s: ProviderStatus, nowMs: number): Decision {
  if (s.orderRef !== orderRef) return { ok: false, reason: 'order_ref_mismatch' }
  if (s.state !== 'paid') return { ok: false, reason: s.state === 'failed' ? 'payment_failed' : 'not_paid_yet' }
  if (s.currency !== 'INR') return { ok: false, reason: 'wrong_currency' }
  if (!Number.isInteger(s.amountPaise) || s.amountPaise !== order.totalPaise) return { ok: false, reason: 'amount_mismatch' }
  const txnId = (s.txnId ?? '').trim()
  if (txnId === '') return { ok: false, reason: 'no_transaction_id' }
  const paidMs = s.paidAt ? Date.parse(s.paidAt) : NaN
  if (Number.isNaN(paidMs)) return { ok: false, reason: 'no_paid_time' }
  if (paidMs > nowMs + SKEW_MS || paidMs < nowMs - MAX_AGE_MS) return { ok: false, reason: 'paid_time_out_of_range' }
  return { ok: true, txnId, paidAt: new Date(paidMs).toISOString() }
}
