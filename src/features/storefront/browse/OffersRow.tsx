import { t } from '../i18n'
import type { StoreProduct } from '../types'
import { bestOffer } from './catalogView'
import { StoreProductCard } from './StoreProductCard'

/** The row of smaller cards under the search ("Best Sellers" in the design): here the products with a live offer. */
export function OffersRow({ slug, products }: { slug: string; products: StoreProduct[] }) {
  const offers = products.filter((p) => p.is_available && bestOffer(p) !== null).slice(0, 10)
  if (offers.length === 0) return null
  return (
    <section className="flex flex-col gap-3" aria-label={t('catalog.offers')}>
      <h2 className="px-4 font-display text-base tracking-[-0.4px]">{t('catalog.offers')}</h2>
      <ul className="flex gap-3 overflow-x-auto px-4">
        {offers.map((p) => (
          <StoreProductCard key={p.id} slug={slug} product={p} compact />
        ))}
      </ul>
    </section>
  )
}
