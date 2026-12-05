import { Link, useParams } from 'react-router-dom'
import { Page } from '../../app/Page'
import { EmptyState, ErrorState, Skeleton } from '../../components/ui'
import { OfferForm, offerTitle } from './components/OfferForm'
import { useOfferVariants } from './hooks/useShop'

/** /pricing/:productId: the offer of every variant of one product, one card each. */
export function ProductOffersPage() {
  const { productId } = useParams()
  const variants = useOfferVariants()
  const rows = variants.data?.filter((v) => v.products.id === productId) ?? []
  const name = rows[0]?.products.name ?? 'Offers'

  return (
    <Page title={name} back="/catalog?view=prices">
      {variants.isPending ? (
        <Skeleton className="h-64 w-full" />
      ) : variants.isError ? (
        <ErrorState error={variants.error} onRetry={() => void variants.refetch()} />
      ) : rows.length === 0 ? (
        <EmptyState
          title="Nothing to set here"
          description="This product has no sellable sizes, or it is not in your shop."
          action={
            <Link to="/catalog?view=prices" className="font-medium underline underline-offset-4">
              Back to Prices &amp; Offers
            </Link>
          }
        />
      ) : (
        <div className="flex flex-col gap-4">
          {rows.map((v) => (
            <section
              key={v.id}
              className="flex flex-col gap-3 rounded-2xl border border-border bg-surface p-4"
            >
              <h2 className="font-display text-lg">{offerTitle(v)}</h2>
              <OfferForm variant={v} />
            </section>
          ))}
        </div>
      )}
    </Page>
  )
}
