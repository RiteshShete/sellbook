import { Search } from 'lucide-react'
import { useState } from 'react'
import { EmptyArt, EmptyState, ErrorState, Skeleton, UnderlineTabs } from '../../../components/ui'
import { useDebouncedValue } from '../../../lib/useDebouncedValue'
import { LIST_LIMIT, type OrderTab } from '../api/ordersApi'
import { useOrders } from '../hooks/useOrders'
import { ORDER_TABS } from '../pipeline'
import { DeliveryCard } from './DeliveryCard'
import { OrderCard } from './OrderCard'
import { OrderCardList } from './OrderCardList'

interface Props {
  tab: OrderTab
  onTab: (tab: OrderTab) => void
  /** Opened from Today's search box: ready to type. A plain tab visit must not pop the keyboard. */
  autoFocusSearch?: boolean
}

/** Status filter, search and the order list. */
export function OrderListView({ tab, onTab, autoFocusSearch = false }: Props) {
  const [search, setSearch] = useState('')
  const term = useDebouncedValue(search.trim(), 300)
  // A search looks through every status (New orders have no tab here: they are on Today).
  const shown: OrderTab = term ? 'all' : tab
  const orders = useOrders(shown, term)

  return (
    <div className="flex flex-col gap-3">
      <UnderlineTabs label="Order status" options={ORDER_TABS} value={tab} onChange={onTab} />
      <label className="relative block">
        <span className="sr-only">Search orders</span>
        <Search className="pointer-events-none absolute top-3 left-3 h-5 w-5 text-muted" />
        <input
          type="search"
          placeholder="Name, phone, order or bill no."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          autoFocus={autoFocusSearch}
          className="min-h-11 w-full rounded-xl border border-border bg-surface pr-4 pl-10 outline-none placeholder:text-text/50 focus:border-text focus:ring-1 focus:ring-text"
        />
      </label>

      {orders.isPending ? (
        <div className="flex flex-col gap-2" role="status" aria-label="Loading">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-16 w-full" />
        </div>
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <EmptyState
          art={shown === 'ready' && !term ? <EmptyArt /> : undefined}
          title={term ? 'No matching orders' : shown === 'ready' ? 'Nothing to deliver' : 'No orders here'}
          description={
            term
              ? 'Try another name, phone or number.'
              : tab === 'ready'
                ? 'Orders you mark ready on Today show up here.'
                : undefined
          }
        />
      ) : (
        <>
          {shown === 'ready' ? (
            // Ready orders are for handing over: Delivered, call and maps on each card.
            <div className={orders.isPlaceholderData ? 'opacity-60' : ''}>
              <OrderCardList orders={orders.data} renderItem={(o) => <DeliveryCard key={o.id} order={o} />} />
            </div>
          ) : (
            <ul
              className={`divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface ${orders.isPlaceholderData ? 'opacity-60' : ''}`}
            >
              {orders.data.map((o) => (
                <OrderCard key={o.id} order={o} showStatus={shown === 'all'} />
              ))}
            </ul>
          )}
          {orders.data.length === LIST_LIMIT && (
            <p className="text-center text-sm text-muted">
              Showing the latest {LIST_LIMIT}. Search to find older orders.
            </p>
          )}
        </>
      )}
    </div>
  )
}
