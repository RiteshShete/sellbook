import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ErrorState, Skeleton, toast } from '../../../components/ui'
import { toWaMeLink } from '../../../lib/phone'
import { fromPriceOf } from '../browse/catalogView'
import { Ico } from '../components/Ico'
import { ShopNotFound } from '../components/ShopNotFound'
import { StorePage } from '../components/StoreBar'
import { VegMark } from '../components/VegMark'
import { useStoreCatalog, useStoreShop } from '../hooks/useStore'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import { BuyBar } from './BuyBar'
import { ProductDetails } from './ProductDetails'
import { ProductGallery } from './ProductGallery'
import { VariantPicker } from './VariantPicker'

/** Hands the page to the phone's share sheet, or copies its address where there is none. A cancelled share is not an error. */
async function sharePage(name: string) {
  const url = window.location.href
  try {
    if (navigator.share) await navigator.share({ title: name, url })
    else {
      await navigator.clipboard.writeText(url)
      toast.success(tp('order.copied'))
    }
  } catch (e) {
    if (!(e instanceof DOMException && e.name === 'AbortError'))
      toast.error('Could not share. Please copy the address from your browser.')
  }
}

/** /<shop>/products/<id>: pictures, choose an option, details, contact, and the buy bar (Figma 869:383). */
export function StoreProductPage() {
  const { slug = '', productId = '' } = useParams()
  const shop = useStoreShop(slug)
  const catalog = useStoreCatalog(slug)
  const [chosen, setChosen] = useState<string | null>(null)
  const bar = { slug, title: 'Product Details', back: storefrontPath(slug) }

  if (shop.isPending || catalog.isPending)
    return (
      <StorePage {...bar}>
        <Skeleton className="m-4 h-72" />
      </StorePage>
    )
  if (shop.isError || catalog.isError) {
    return (
      <StorePage {...bar}>
        <div className="p-4">
          <ErrorState
            error={shop.error ?? catalog.error}
            onRetry={() => void Promise.all([shop.refetch(), catalog.refetch()])}
          />
        </div>
      </StorePage>
    )
  }
  if (!shop.data || !catalog.data) return <ShopNotFound />
  const product = catalog.data.products.find((p) => p.id === productId)
  if (!product) {
    return (
      <StorePage {...bar} className="px-6 py-8">
        <p className="mb-3">{tp('product.notFound')}</p>
        <Link to={storefrontPath(slug)} className="font-medium underline underline-offset-4">
          {t('shop.back')}
        </Link>
      </StorePage>
    )
  }

  // One variant: no choice to make. Several: the customer picks.
  const variantId =
    chosen ?? (product.variants.length === 1 ? (product.variants[0]?.id ?? null) : null)
  const variant = product.variants.find((v) => v.id === variantId)
  const wa = shop.data.whatsapp ? toWaMeLink(shop.data.whatsapp, `Hi ${shop.data.name}`) : null
  return (
    <StorePage {...bar} className="gap-4 px-4 pb-28 pt-4">
      <ProductGallery paths={product.image_paths} name={product.name} />
      <div className="flex items-start justify-between gap-2">
        <h2 className="min-w-0 text-base font-medium leading-[22px]">{product.name}</h2>
        <div className="flex shrink-0 items-center gap-2">
          <VegMark type={product.veg_type} showText />
          <button
            type="button"
            aria-label={'Share this product'}
            onClick={() => void sharePage(product.name)}
            className="-my-2 -mr-2 grid h-11 w-11 place-items-center"
          >
            <Ico name="share" size={32} />
          </button>
        </div>
      </div>
      {product.lead_time_days != null && (
        <p className="-mt-2 text-sm font-medium text-info-ink">
          {tp('product.madeToOrder', { n: product.lead_time_days })}
        </p>
      )}
      {product.is_available && product.variants.length > 1 && (
        <VariantPicker variants={product.variants} value={variantId} onChange={setChosen} />
      )}
      <ProductDetails product={product} shop={shop.data} />
      {wa && (
        <a
          href={wa}
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center justify-center gap-2 rounded-xl border border-teal px-4 font-medium"
        >
          <Ico name="chat" size={20} /> {'Contact Shop'}
        </a>
      )}
      <BuyBar slug={slug} product={product} variant={variant} from={fromPriceOf(product)} />
    </StorePage>
  )
}
