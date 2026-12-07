import type { z } from 'zod'
import type { DeliveryQuoteSchema } from '../contract'
import type { StoreShop } from '../types'

export type DeliveryQuote = z.infer<typeof DeliveryQuoteSchema>

/** The 6-digit pincode of the address being used (a saved one, or the one being typed), or null while it is incomplete. */
export function pincodeFor(addressId: string | null, saved: { id: string; pincode: string }[], typed: string | undefined): string | null {
  const raw = addressId === null ? (typed ?? '').trim() : (saved.find((a) => a.id === addressId)?.pincode ?? '')
  return /^[1-9][0-9]{5}$/.test(raw) ? raw : null
}

/** The shop with the delivery rule of this address's area (the flat rule while there is no quote). The server decides in the end. */
export function shopWithQuote(shop: StoreShop, quote: DeliveryQuote | undefined): StoreShop {
  return quote?.deliverable ? { ...shop, delivery_fee: quote.fee, free_delivery_above: quote.free_above } : shop
}
