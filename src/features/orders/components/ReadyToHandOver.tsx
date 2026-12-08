import { Link } from 'react-router-dom'
import { ErrorState } from '../../../components/ui'
import { sortByDue } from '../dueGroups'
import { useOrders } from '../hooks/useOrders'
import { DeliveryCard } from './DeliveryCard'
import { OrderCardList } from './OrderCardList'

const PREVIEW = 3

/**
 * Today: the orders marked ready, with Delivered one tap away. Only the first few show; the rest are
 * in Orders > Ready. Nothing shows while loading or when nothing is ready (the overview cards carry the counts).
 */
export function ReadyToHandOver() {
  const ready = useOrders('ready', '')
  if (ready.isError) return <ErrorState error={ready.error} onRetry={() => void ready.refetch()} />
  if (!ready.data || ready.data.length === 0) return null
  const first = sortByDue(ready.data).slice(0, PREVIEW)

  return (
    <section aria-labelledby="ready-to-hand-over" className="flex flex-col gap-3">
      <h2 id="ready-to-hand-over" className="font-display text-xl">
        Ready to hand over
      </h2>
      <OrderCardList flat orders={first} renderItem={(o) => <DeliveryCard key={o.id} order={o} />} />
      {ready.data.length > PREVIEW && (
        <Link to="/orders?tab=ready" className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">
          See all {ready.data.length} ready orders
        </Link>
      )}
    </section>
  )
}
