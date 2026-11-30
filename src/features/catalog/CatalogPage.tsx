import { FileUp, Plus, Tags, Tag } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'
import { Page } from '../../app/Page'
import { NextStepLink } from '../onboarding/NextStepLink'
import { Badge, EmptyState, ErrorState, Skeleton, UnderlineTabs } from '../../components/ui'
import { pluralize } from '../../lib/format'
import { useCanWrite } from '../plan/hooks/usePlan'
import { OnlineShopBody } from '../shop/OnlineShopBody'
import { ImportEntryCards } from '../productImport/components/ImportEntryCards'
import { ProductCard } from './components/ProductCard'
import { SoldOutSwitch } from './components/SoldOutSwitch'
import { ProductFilters, ProductGrid, sectionTitle } from './components/ProductGrid'
import { useProductBrowser } from './hooks/useProductBrowser'

/**
 * Outlined, in the header: deliberately unlike the filled floating "New order" button on Home
 * and Delivery, so adding a product is never mistaken for taking an order.
 */
const addLink =
  'inline-flex min-h-11 items-center gap-1 rounded-xl border border-text bg-surface px-4 text-sm font-semibold text-text active:bg-surface-2'

type View = 'products' | 'shop'

const VIEWS: { value: View; label: string }[] = [
  { value: 'products', label: 'Products' },
  { value: 'shop', label: 'Online shop' },
]

/** Shop: what you sell (Products) and how it sells online (Online shop: set-up checklist, publish, link, look). */
export function CatalogPage() {
  const [params, setParams] = useSearchParams()
  const view: View = params.get('view') === 'shop' ? 'shop' : 'products'
  const canWrite = useCanWrite()

  const addButton = (
    <Link to="/catalog/new" className={addLink}>
      <Plus className="h-5 w-5" /> Add product
    </Link>
  )

  return (
    <Page title="Shop" action={view === 'products' && canWrite ? addButton : undefined} menu>
      <div className="flex flex-col gap-4">
        <UnderlineTabs
          label="Shop view"
          options={VIEWS}
          value={view}
          onChange={(v) => setParams(v === 'shop' ? { view: 'shop' } : {}, { replace: true })}
        />
        {view === 'products' ? (
          <ProductsBody />
        ) : canWrite ? (
          <OnlineShopBody />
        ) : (
          // The online shop screen changes things, so an ended plan sees this message instead (as the other edit screens do).
          <EmptyState
            title="The shop is read-only"
            description="Your plan has ended, so the online shop cannot be changed. Your data is safe."
            action={
              <Link to="/plan" className="font-medium underline underline-offset-4">
                See plans
              </Link>
            }
          />
        )}
      </div>
    </Page>
  )
}

function ProductsBody() {
  const b = useProductBrowser()
  const canWrite = useCanWrite()

  return (
    <>
      {b.products.isPending ? (
        <div className="grid grid-cols-2 gap-3" role="status" aria-label="Loading">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      ) : b.products.isError ? (
        <ErrorState error={b.products.error} onRetry={() => void b.products.refetch()} />
      ) : b.all.length === 0 ? (
        <div className="flex flex-col gap-4">
          <EmptyState
            title="No products yet"
            description="Add the things you sell, with a price for each size or flavour."
            action={<NextStepLink />}
          />
          {canWrite && <ImportEntryCards />}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          <ProductFilters
            query={b.query}
            onQuery={b.setQuery}
            filter={b.filter}
            onFilter={b.setFilter}
            categories={b.categories}
            showUncategorised={b.showUncategorised}
          />
          <div className="flex items-center justify-between gap-2 text-sm text-muted">
            <p>{pluralize(b.all.length, 'product')}. Tap one to change prices or sizes.</p>
            <div className="flex shrink-0 items-center">
              <Link
                to="/catalog/categories"
                className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium text-text underline underline-offset-4"
              >
                <Tags className="h-4 w-4" /> Categories
              </Link>
              <Link
                to="/pricing"
                className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium text-text underline underline-offset-4"
              >
                <Tag className="h-4 w-4" /> Prices &amp; offers
              </Link>
              {canWrite && (
                <Link
                  to="/catalog/configure"
                  className="inline-flex min-h-11 items-center gap-1 rounded-xl px-2 font-medium text-text underline underline-offset-4"
                >
                  <FileUp className="h-4 w-4" /> Configure
                </Link>
              )}
            </div>
          </div>
          {b.sections.length === 0 ? (
            <EmptyState title="No products match" description="Try a different word or category." />
          ) : (
            b.sections.map((s) => (
              <section key={s.category?.id ?? 'none'} className="flex flex-col gap-2">
                {b.categories.length > 0 && (
                  <h2 className="font-display text-xl">{sectionTitle(s)}</h2>
                )}
                <ProductGrid>
                  {s.products.map((p) => (
                    <ProductCard
                      key={p.id}
                      product={p}
                      to={`/catalog/${p.id}`}
                      footer={<SoldOutSwitch productId={p.id} name={p.name} available={p.is_available} />}
                      extra={
                        !p.is_active ? (
                          <span className="mt-1">
                            <Badge>Hidden</Badge>
                          </span>
                        ) : undefined
                      }
                    />
                  ))}
                </ProductGrid>
              </section>
            ))
          )}
        </div>
      )}
    </>
  )
}
