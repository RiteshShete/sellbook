import { Link } from 'react-router-dom'
import { formatINR } from '../../../lib/money'
import { variantLabel } from '../../../lib/variants'
import { useAuth } from '../../auth/useAuth'
import { imageUrl } from '../api/storefrontApi'
import { VegMark } from '../components/VegMark'
import { t } from '../i18n'
import { storefrontPath } from '../paths'
import type { StoreProduct } from '../types'
import { AddControl } from './AddControl'
import { bestOffer, fromPriceOf } from './catalogView'

/**
 * One product (Figma 869:161): picture (the small size only), name, what it is, the price on a green tag with the normal
 * price struck through, and the Add pill. `compact` is the smaller card of the Offers row.
 */
export function StoreProductCard({
  slug,
  product,
  compact = false,
}: {
  slug: string
  product: StoreProduct
  compact?: boolean
}) {
  const { client } = useAuth()
  const from = fromPriceOf(product)
  const offer = bestOffer(product)
  const cover = product.image_paths[0]
  const listFrom =
    product.variants.length > 0 ? Math.min(...product.variants.map((v) => v.price)) : null
  const first = product.variants[0]
  const what =
    product.variants.length === 1 && first
      ? variantLabel(first)
      : t('product.options', { n: product.variants.length })
  return (
    <li className={`flex min-w-0 flex-col ${compact ? 'w-[137.5px] shrink-0' : ''}`}>
      <Link to={`${storefrontPath(slug)}/${product.id}`} className="flex flex-col">
        <div
          className={`relative w-full overflow-hidden rounded-lg border border-border bg-surface-2 ${compact ? 'h-[135.7px]' : 'aspect-[151/149]'}`}
        >
          {cover && (
            <img
              src={imageUrl(client, cover, true)}
              alt=""
              loading="lazy"
              width={400}
              height={400}
              className="h-full w-full object-cover"
            />
          )}
          {!product.is_available && (
            <span className="absolute inset-0 grid place-items-center bg-surface/80 text-sm font-medium">
              {t('product.soldOut')}
            </span>
          )}
        </div>
        <div className="flex flex-col gap-2 pt-1">
          <div>
            <div className="flex items-start justify-between gap-2">
              <h2
                className={`min-w-0 break-words font-medium ${compact ? 'text-[14.6px] leading-5' : 'text-base leading-[22px]'}`}
              >
                {product.name}
              </h2>
              <VegMark type={product.veg_type} />
            </div>
            <p
              className={`text-muted ${compact ? 'text-[12.8px] leading-[18px]' : 'text-sm leading-5'}`}
            >
              {what}
            </p>
          </div>
          {from !== null && (
            <p className="flex items-center gap-1">
              <span
                className={`rounded bg-success px-0.5 font-semibold text-on-success ${compact ? 'text-base leading-5' : 'text-lg leading-[22px]'}`}
              >
                {formatINR(from)}
              </span>
              {listFrom !== null && listFrom > from && (
                <s className={`text-muted ${compact ? 'text-[12.8px]' : 'text-sm'}`}>
                  {formatINR(listFrom)}
                </s>
              )}
            </p>
          )}
          {offer && (
            <p className="text-xs font-medium text-success-ink">
              {offer.label}
              {offer.hint && ` · ${offer.hint}`}
            </p>
          )}
        </div>
      </Link>
      <AddControl slug={slug} product={product} size={compact ? 'sm' : 'md'} />
    </li>
  )
}
