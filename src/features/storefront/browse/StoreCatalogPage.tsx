import { lazy, Suspense, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Button, EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import { ShopNotFound } from '../components/ShopNotFound'
import { StorePage } from '../components/StoreBar'
import { useStoreCatalog, useStoreShop } from '../hooks/useStore'
import { t } from '../i18n'
import { filterProducts, firstPages } from './catalogView'
import { CatalogSearch } from './CatalogSearch'
import { CategoryChips } from './CategoryChips'
import { OffersRow } from './OffersRow'
import { ShopInfo } from './ShopInfo'
import { StoreProductCard } from './StoreProductCard'

// Its own chunk: the first screen does not download the banners code (STOREFRONT_PLAN 9.5 budget).
const BannerCarousel = lazy(() => import('./BannerCarousel'))

/** /<shop>/products: the public catalogue (Figma 869:161). Loading, not found, error and empty states are all handled. */
export function StoreCatalogPage() {
  const { slug = '' } = useParams()
  const shop = useStoreShop(slug)
  const catalog = useStoreCatalog(slug)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')
  const [pages, setPages] = useState(1)

  if (shop.isPending || catalog.isPending) {
    return (
      <StorePage slug={slug} h1>
        <div className="flex flex-col gap-3 p-4" role="status" aria-label={t('loading')}>
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-2 gap-3">
            <Skeleton className="aspect-square" />
            <Skeleton className="aspect-square" />
          </div>
        </div>
      </StorePage>
    )
  }
  if (shop.isError || catalog.isError) {
    return (
      <StorePage slug={slug}>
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

  const matches = filterProducts(catalog.data, query, category)
  const { items: shown, more } = firstPages(matches, pages)
  return (
    <StorePage slug={slug} h1 className="gap-6 pb-12 pt-4">
      <CatalogSearch
        query={query}
        onQuery={(q) => {
          setQuery(q)
          setPages(1)
        }}
      />
      {query === '' && (
        <Suspense fallback={null}>
          <BannerCarousel slug={slug} />
        </Suspense>
      )}
      <ShopInfo shop={shop.data} />
      {catalog.data.products.length === 0 ? (
        <EmptyState title={t('catalog.empty.title')} description={t('catalog.empty.body')} />
      ) : (
        <>
          {query === '' && category === 'all' && (
            <OffersRow slug={slug} products={catalog.data.products} />
          )}
          <div className="flex flex-col gap-3">
            <CategoryChips
              catalog={catalog.data}
              category={category}
              onCategory={(c) => {
                setCategory(c)
                setPages(1)
              }}
            />
            {matches.length === 0 ? (
              <p className="px-4 text-muted">{t('catalog.noMatch')}</p>
            ) : (
              <ul className="stagger-in grid grid-cols-2 gap-x-3 gap-y-4 px-4">
                {shown.map((p) => (
                  <StoreProductCard key={p.id} slug={slug} product={p} />
                ))}
              </ul>
            )}
            {more && (
              <div className="px-4">
                <Button variant="secondary" block onClick={() => setPages(pages + 1)}>
                  {t('catalog.more')}
                </Button>
              </div>
            )}
          </div>
        </>
      )}
    </StorePage>
  )
}
