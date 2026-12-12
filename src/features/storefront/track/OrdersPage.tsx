import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { EmptyState, ErrorState, Skeleton } from '../../../components/ui'
import { formatDateTime } from '../../../lib/dates'
import { formatINR } from '../../../lib/money'
import { useAuth } from '../../auth/useAuth'
import { StorePage } from '../components/StoreBar'
import { useMyOrders } from '../hooks/useStore'
import { t } from '../i18n'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import { orderEnding } from './timeline'

const labelOf = (o: { status: string; confirmation_status: string }) => {
  const ending = orderEnding({ status: o.status as 'new', confirmation_status: o.confirmation_status as 'pending' })
  if (ending) return tp(ending === 'declined' ? 'order.declined.short' : 'order.cancelled.short')
  if (o.status === 'delivered') return tp('order.step.delivered')
  if (o.status === 'ready') return tp('order.step.ready')
  return o.confirmation_status === 'pending' ? tp('orders.waiting') : tp('order.step.confirmed')
}

const button = 'inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border border-border px-5 text-sm font-semibold'

/** /<shop>/orders (Figma 875:239): the customer's orders at this shop, newest first. */
export function OrdersPage() {
  const { slug = '' } = useParams()
  const location = useLocation()
  const { status } = useAuth()
  const orders = useMyOrders(slug)

  if (status === 'signedOut') return <Navigate to={storefrontPath(slug, 'login')} replace state={{ from: location.pathname }} />
  return (
    <StorePage slug={slug} className="items-center gap-5 px-6 py-8">
      <h1 className="w-full max-w-sm font-display text-3xl tracking-[-0.6px]">{tp('orders.title')}</h1>
      {orders.isPending ? (
        <Skeleton className="h-32 w-full max-w-sm" />
      ) : orders.isError ? (
        <ErrorState error={orders.error} onRetry={() => void orders.refetch()} />
      ) : orders.data.length === 0 ? (
        <EmptyState title={tp('orders.empty')} description={tp('orders.emptyBody')} />
      ) : (
        <ul className="flex w-full max-w-sm flex-col gap-5">
          {orders.data.map((o) => {
            const open = o.status === 'new' || o.status === 'ready'
            return (
              <li key={o.id} className="flex flex-col gap-3 rounded-xl border border-border bg-surface px-4 py-3">
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="whitespace-nowrap font-medium">{tp('order.no', { no: o.order_no })}</span>
                    <span className={`shrink-0 whitespace-nowrap rounded-md px-2 py-1 text-[13.7px] font-medium ${o.status === 'delivered' ? 'bg-success text-on-success' : 'bg-surface-2 text-text'}`}>{labelOf(o)}</span>
                  </div>
                  <p className="text-sm text-muted">{tp('orders.placed', { date: formatDateTime(o.created_at), total: formatINR(o.total) })}</p>
                </div>
                <Link to={`${storefrontPath(slug, 'orders')}/${o.id}`} className={`${button} w-full`}>
                  {open ? tp('orders.track') : tp('orders.view')}
                </Link>
              </li>
            )
          })}
        </ul>
      )}
      <Link to={storefrontPath(slug)} className="inline-flex min-h-11 items-center font-medium underline underline-offset-4">{t('shop.back')}</Link>
    </StorePage>
  )
}
