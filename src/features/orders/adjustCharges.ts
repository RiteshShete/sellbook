import { parseMoneyInput, type Paise } from '../../lib/money'
import type { Charges } from './api/ordersApi'

interface ChargeOrder {
  total: Paise
  discount: Paise
  delivery_fee?: Paise | null
}

export type ChargeDraft =
  | { ok: true; charges: Charges; total: Paise; changed: boolean }
  | { ok: false; error: string }

/**
 * The corrected delivery charge and discount typed at hand-over, in integer paise, with the new total (B3:
 * items + delivery charge - discount). The database does the same sum; this only previews it. An empty field keeps
 * the order's own value. The discount can never be more than the items (the database refuses it too).
 */
export function draftCharges(order: ChargeOrder, feeText: string, discountText: string): ChargeDraft {
  const fee0 = order.delivery_fee ?? 0
  const items = order.total + order.discount - fee0
  const fee = feeText.trim() === '' ? fee0 : parseMoneyInput(feeText)
  const discount = discountText.trim() === '' ? order.discount : parseMoneyInput(discountText)
  if (fee === null) return { ok: false, error: 'Enter the delivery charge as an amount' }
  if (discount === null) return { ok: false, error: 'Enter the discount as an amount' }
  if (discount > items) return { ok: false, error: 'The discount cannot be more than the items' }
  return {
    ok: true,
    charges: { delivery_fee: fee, discount },
    total: items + fee - discount,
    changed: fee !== fee0 || discount !== order.discount,
  }
}
