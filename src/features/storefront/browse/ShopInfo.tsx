import { formatINR } from '../../../lib/money'
import { t } from '../i18n'
import type { StoreShop } from '../types'

/**
 * What the design leaves out but a customer must be told: that the shop is closed, its announcement, and the delivery
 * terms (and the FSSAI number for food shops). Quiet text, no heading: the shop name is in the bar.
 */
export function ShopInfo({ shop }: { shop: StoreShop }) {
  const terms = [
    shop.min_order > 0 ? t('shop.minOrder', { amount: formatINR(shop.min_order) }) : null,
    shop.free_delivery_above !== null
      ? t('shop.freeFrom', { amount: formatINR(shop.free_delivery_above) })
      : null,
    shop.delivery_note,
    shop.fssai_no ? t('shop.fssai', { no: shop.fssai_no }) : null,
  ].filter(Boolean)
  const about = [shop.tagline, shop.city].filter(Boolean).join(' · ')
  if (shop.accepts_orders && !shop.banner_text && terms.length === 0 && !about) return null
  return (
    <div className="flex flex-col gap-2 px-4">
      {!shop.accepts_orders && (
        <p role="status" className="rounded-xl bg-surface-2 px-3 py-2 text-sm font-medium">
          {shop.closed_message ?? t('shop.closed')}
        </p>
      )}
      {shop.banner_text && (
        <p className="grid min-h-24 place-items-center rounded-xl bg-teal px-6 py-4 text-center font-display text-xl text-on-accent">
          {shop.banner_text}
        </p>
      )}
      {about && <p className="text-sm text-muted">{about}</p>}
      {terms.length > 0 && <p className="text-sm text-muted">{terms.join(' · ')}</p>}
    </div>
  )
}
