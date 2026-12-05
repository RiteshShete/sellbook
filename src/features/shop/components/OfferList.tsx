import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Button, ConfirmDialog, EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import { offerState } from '../../../lib/offers'
import { useEndOffers, useOfferVariants } from '../hooks/useShop'
import type { OfferVariant } from '../schemas'
import { BulkOfferBar } from './BulkOfferBar'

function ProductRow(props: { rows: OfferVariant[]; ticked: boolean; onTick: () => void }) {
  const { rows, ticked, onTick } = props
  const first = rows[0]
  if (!first) return null
  const running = rows.filter((v) => {
    const st = offerState(v).status
    return st === 'active' || st === 'scheduled'
  }).length
  return (
    <li className="flex min-h-14 items-center gap-3 px-4 py-2">
      <input
        type="checkbox"
        className="h-5 w-5 shrink-0"
        checked={ticked}
        onChange={onTick}
        aria-label={`Select ${first.products.name}`}
      />
      <div className="min-w-0 flex-1">
        <p className="truncate font-medium">{first.products.name}</p>
        {running > 0 && (
          <p className="text-sm text-muted">
            {running} of {rows.length} with an offer
          </p>
        )}
      </div>
      <Link
        to={`/pricing/${first.products.id}`}
        className="inline-flex min-h-11 items-center rounded-xl border border-border-strong bg-surface px-4 text-sm font-semibold active:bg-surface-2"
        aria-label={`Open offers of ${first.products.name}`}
      >
        Open
      </Link>
    </li>
  )
}

export function OfferList() {
  const variants = useOfferVariants()
  const endAll = useEndOffers()
  const [ticked, setTicked] = useState<string[]>([])
  const [confirmEnd, setConfirmEnd] = useState(false)

  if (variants.isPending) return <Skeleton className="h-40 w-full" />
  if (variants.isError)
    return <ErrorState error={variants.error} onRetry={() => void variants.refetch()} />
  if (variants.data.length === 0) {
    return (
      <EmptyState
        title="No products yet"
        description="Add products in Shop, then set offers here."
      />
    )
  }

  const byProduct = new Map<string, OfferVariant[]>()
  for (const v of variants.data)
    byProduct.set(v.products.id, [...(byProduct.get(v.products.id) ?? []), v])
  const toggle = (rows: OfferVariant[]) => {
    const ids = rows.map((v) => v.id)
    setTicked((t) =>
      ids.every((id) => t.includes(id))
        ? t.filter((x) => !ids.includes(x))
        : [...new Set([...t, ...ids])],
    )
  }
  const anyOffer = variants.data.some((v) => v.offer_price !== null)

  return (
    <div className="flex flex-col gap-3">
      {ticked.length > 0 && <BulkOfferBar ids={ticked} onDone={() => setTicked([])} />}
      <ul className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
        {[...byProduct.values()].map((rows) => (
          <ProductRow
            key={rows[0]?.products.id}
            rows={rows}
            ticked={rows.every((v) => ticked.includes(v.id))}
            onTick={() => toggle(rows)}
          />
        ))}
      </ul>
      {anyOffer && (
        <Button variant="ghost" className="text-danger" onClick={() => setConfirmEnd(true)}>
          End all offers
        </Button>
      )}
      <ConfirmDialog
        open={confirmEnd}
        title="End all offers?"
        message="Every item goes back to its normal price straight away."
        confirmLabel="End all offers"
        destructive
        busy={endAll.isPending}
        onConfirm={() => endAll.mutate(null, { onSuccess: () => setConfirmEnd(false) })}
        onCancel={() => setConfirmEnd(false)}
      />
    </div>
  )
}
