import { isValidVpa } from '../../lib/upi'
import type { Product } from '../catalog/schemas'
import { MISSING_TEXT, type Shop } from './schemas'

export type ChecklistItem = keyof typeof MISSING_TEXT

/** What the shop-set-up checklist looks at; all of it is already loaded by other screens. */
export interface ChecklistInput {
  shop: Pick<Shop, 'whatsapp' | 'pay_upi' | 'pay_cod'>
  settings: { shop_name: string; upi_id: string | null; payee_name: string | null }
  products: Product[]
  recoveryEmailVerified: boolean
  /** From my_plan(); null while unknown (treated as active, the database decides). */
  planStatus: string | null
}

/**
 * What still blocks publishing, in the order shown. It mirrors the checks of the database function
 * `set_shop_published` (the database still decides when "Publish" is pressed; "slug" and "fulfilment" can
 * never be missing once a shop exists, so they are not listed).
 */
export function missingForPublish(i: ChecklistInput): ChecklistItem[] {
  const missing: ChecklistItem[] = []
  if (i.settings.shop_name.trim() === '') missing.push('shop_name')
  const sellable = i.products.some(
    (p) => p.is_active && p.is_available && p.variants.some((v) => v.is_active && v.price > 0),
  )
  if (!sellable) missing.push('available_variant')
  if (i.shop.whatsapp === null) missing.push('whatsapp')
  if (!i.recoveryEmailVerified) missing.push('recovery_email')
  const upiOk =
    i.shop.pay_upi &&
    isValidVpa(i.settings.upi_id ?? '') &&
    (i.settings.payee_name ?? '').trim() !== ''
  if (!(i.shop.pay_cod || upiOk)) missing.push('payment_method')
  if (i.planStatus !== null && i.planStatus !== 'trial' && i.planStatus !== 'active')
    missing.push('plan_active')
  return missing
}

/** The six rows of the checklist, each with a short name and where to fix it ('here' = on the same screen). */
export const CHECKLIST_ROWS: {
  item: ChecklistItem
  label: string
  fix: { to: string; label: string } | null
}[] = [
  { item: 'shop_name', label: 'Shop name', fix: { to: '/settings', label: 'Open Settings' } },
  {
    item: 'available_variant',
    label: 'A product customers can order',
    fix: { to: '/catalog/new', label: 'Add a product' },
  },
  { item: 'whatsapp', label: 'WhatsApp number', fix: null },
  {
    item: 'recovery_email',
    label: 'Recovery email confirmed',
    fix: { to: '/account', label: 'Open Account' },
  },
  {
    item: 'payment_method',
    label: 'A way for customers to pay',
    fix: { to: '/settings', label: 'Open Settings' },
  },
  { item: 'plan_active', label: 'Plan active', fix: { to: '/plan', label: 'See plans' } },
]
