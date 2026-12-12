import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { ErrorState, Skeleton } from '../../../components/ui'
import { useAuth } from '../../auth/useAuth'
import { StorePage } from '../components/StoreBar'
import { useStoreOrder } from '../hooks/useStore'
import { storefrontPath } from '../paths'
import { PaymentPanel } from './PaymentPanel'
import { paymentView } from './paymentView'

// shortcut: these texts live here (English only, like the rest of the shop) so they stay out of the shell every page downloads.
const PAY = 'Pay by UPI below, then tell the shop. They confirm it once they see the money.'
const MESSAGE: Record<ReturnType<typeof paymentView>, string> = {
  none: 'The shop has your order and will confirm it soon.',
  paid: 'Your payment is confirmed. The shop will get your order ready.',
  cod: 'The shop will confirm your order. You pay when it arrives or when you pick it up.',
  waiting: "We're verifying your UPI payment. The shop confirms it once they see the money.",
  online: 'Finish the payment from the order page. The shop confirms it by itself.',
  pay: PAY,
  rejected: PAY,
  limit: PAY,
}
const button =
  'inline-flex min-h-11 w-full items-center justify-center rounded-xl px-5 text-sm font-semibold'

/** /<shop>/orders/<id>/placed (Figma 869:932): the order is in. An unpaid UPI order shows how to pay right here. */
export function OrderPlacedPage() {
  const { slug = '', orderId = '' } = useParams()
  const location = useLocation()
  const { status } = useAuth()
  const order = useStoreOrder(orderId)

  if (status === 'signedOut')
    return (
      <Navigate to={storefrontPath(slug, 'login')} replace state={{ from: location.pathname }} />
    )
  if (order.isPending)
    return (
      <StorePage slug={slug} cart={false}>
        <Skeleton className="m-4 h-72" />
      </StorePage>
    )
  if (order.isError)
    return (
      <StorePage slug={slug} cart={false}>
        <div className="p-4">
          <ErrorState error={order.error} onRetry={() => void order.refetch()} />
        </div>
      </StorePage>
    )
  const o = order.data
  const view = paymentView(o)

  return (
    <StorePage slug={slug} cart={false} className="items-center gap-4 px-4 pb-10 pt-6 text-center">
      <img
        src={`${import.meta.env.BASE_URL}store/order-placed.png`}
        alt=""
        width={180}
        height={180}
        className="h-[180px] w-[180px] object-contain"
      />
      <p className="text-sm font-semibold tracking-wider text-muted">ORDER {o.order_no}</p>
      <h1 className="font-display text-2xl tracking-[-0.5px]">Order placed successfully</h1>
      <p className="max-w-xs text-sm leading-6 text-muted" role="status">
        {MESSAGE[view]}
      </p>
      {(view === 'pay' || view === 'rejected' || view === 'limit') && (
        <div className="w-full text-left">
          <PaymentPanel order={o} slug={slug} />
        </div>
      )}
      <div className="flex w-full flex-col gap-2.5">
        <Link
          to={`${storefrontPath(slug, 'orders')}/${o.id}`}
          className={`${button} bg-primary text-primary-fg active:bg-primary-active`}
        >
          Track Order
        </Link>
        <Link to={storefrontPath(slug)} className={`${button} border border-border-strong`}>
          Continue Shopping
        </Link>
      </div>
    </StorePage>
  )
}
