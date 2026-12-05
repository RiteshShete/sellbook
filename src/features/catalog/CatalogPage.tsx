import { FileUp, ListFilter, Plus } from 'lucide-react'
import { lazy, Suspense } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { Page } from '../../app/Page'
import { NextStepLink } from '../onboarding/NextStepLink'
import { Badge, EmptyState, ErrorState, Skeleton, UnderlineTabs } from '../../components/ui'
import { useCanWrite } from '../plan/hooks/usePlan'
import { OnlineShopBody } from '../shop/OnlineShopBody'
import { ImportEntryCards } from '../productImport/components/ImportEntryCards'
import { ProductCard } from './components/ProductCard'
import { SoldOutSwitch } from './components/SoldOutSwitch'
import { ProductFilters, ProductGrid, sectionTitle } from './components/ProductGrid'
import { useProductCovers } from './hooks/useCatalog'
import { useProductBrowser } from './hooks/useProductBrowser'

/** Lime, next to the search box: clearly a different button from the floating "New order" one. */
const addLink =
  'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-xl border border-text bg-lime px-3 text-sm font-semibold text-text active:bg-lime-active'

const chip =
  'inline-flex min-h-9 items-center gap-1.5 rounded-full border border-border-strong bg-surface px-3 text-sm font-medium text-text active:bg-surface-2'

// Below the fold and rarely opened: loaded on demand, so the Shop page stays inside its size budget.
const PricingBody = lazy(() =>
  import('../shop/PricingBody').then((m) => ({ default: m.PricingBody })),
)

type View = 'products' | 'shop' | 'prices'

const VIEWS: { value: View; label: string }[] = [
  { value: 'products', label: 'Products' },
  { value: 'shop', label: 'Online shop' },
  { value: 'prices', label: 'Prices & Offers' },
]

/** Shop: what you sell (Products) and how it sells online (Online shop: set-up checklist, publish, link, look). */
export function CatalogPage() {
  const [params, setParams] = useSearchParams()
  const v = params.get('view')
  const view: View = v === 'shop' || v === 'prices' ? v : 'products'
  const canWrite = useCanWrite()

  return (
    <Page title="Shop" menu>
      <div className="flex flex-col gap-4">
        <UnderlineTabs
          label="Shop view"
          compact
          options={VIEWS}
          value={view}
          onChange={(next) =>
            setParams(next === 'products' ? {} : { view: next }, { replace: true })
          }
        />
        {view === 'products' ? (
          <ProductsBody />
        ) : canWrite ? (
          view === 'shop' ? (
            <OnlineShopBody />
          ) : (
            <Suspense fallback={<Skeleton className="h-64 w-full" />}>
              <PricingBody />
            </Suspense>
          )
        ) : (
          // The online shop screen changes things, so an ended plan sees this message instead (as the other edit screens do).
          <EmptyState
            title="The shop is read-only"
            description="Your plan has ended, so the online shop and prices cannot be changed. Your data is safe."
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
  const covers = useProductCovers()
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
            trailing={
              canWrite ? (
                <Link to="/catalog/new" className={addLink}>
                  <Plus className="h-5 w-5" /> Add product
                </Link>
              ) : undefined
            }
          />
          <div className="flex flex-wrap gap-2">
            <Link to="/catalog/categories" className={chip}>
              <ListFilter className="h-4 w-4" /> Categories
            </Link>
            {canWrite && (
              <Link to="/catalog/configure" className={chip}>
                <FileUp className="h-4 w-4" /> Configure
              </Link>
            )}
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
                      cover={covers.data?.[p.id]}
                      footer={
                        <SoldOutSwitch productId={p.id} name={p.name} available={p.is_available} />
                      }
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
