import { useState } from 'react'
import { Link, Navigate, useLocation, useParams } from 'react-router-dom'
import { ConfirmDialog, ErrorState, Skeleton } from '../../../components/ui'
import { formatDate, formatDateTime } from '../../../lib/dates'
import { formatINR } from '../../../lib/money'
import { toWaMeLink } from '../../../lib/phone'
import { useAuth } from '../../auth/useAuth'
import { StorePage } from '../components/StoreBar'
import { useCancelOrder, useStoreOrder } from '../hooks/useStore'
import { tp } from '../i18nPages'
import { storefrontPath } from '../paths'
import type { CustomerOrder } from '../types'
import { PaymentPanel } from './PaymentPanel'
import { StatusTimeline } from './StatusTimeline'

const card = 'rounded-2xl border border-border bg-surface px-3 py-4'
const outline = 'inline-flex min-h-12 flex-1 items-center justify-center rounded-xl border border-border-strong px-3 text-sm font-semibold underline underline-offset-4'

const methodLabel = (o: CustomerOrder) => {
  if (o.payment.method === 'online') return tp('pay.online')
  if (o.payment.method === 'upi') return o.payment.upi_id ? `${tp('checkout.payUpi')} - ${o.payment.upi_id}` : tp('checkout.payUpi')
  return tp('checkout.payCod')
}

/** One badge for where the payment is: the owner's tap makes it paid (Verified for UPI/online, Paid for cash). */
const payBadge = (o: CustomerOrder): { text: string; cls: string } => {
  if (o.payment_status === 'paid') return { text: o.payment.method === 'cod' ? tp('order.badgePaid') : tp('order.badgeVerified'), cls: 'bg-success text-on-success' }
  if (o.payment_claim_status === 'claimed') return { text: tp('order.badgeChecking'), cls: 'bg-surface-2 text-text' }
  return { text: tp('order.unpaid'), cls: 'bg-surface-2 text-muted' }
}

function Row({ label, children, divider }: { label: string; children: React.ReactNode; divider?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${divider ? 'border-t border-border pt-3' : ''}`}>
      <dt className="text-sm text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-right text-sm font-semibold">{children}</dd>
    </div>
  )
}

/** /<shop>/orders/<id> (Figma 874:121): where the order is, what is in it, and what was paid. Checked again every 20 seconds. */
export function OrderPage() {
  const { slug = '', orderId = '' } = useParams()
  const location = useLocation()
  const { status } = useAuth()
  const order = useStoreOrder(orderId)
  const cancel = useCancelOrder(slug)
  const [asking, setAsking] = useState(false)

  if (status === 'signedOut') return <Navigate to={storefrontPath(slug, 'login')} replace state={{ from: location.pathname }} />
  if (order.isPending) return <StorePage slug={slug}><Skeleton className="m-4 h-72" /></StorePage>
  if (order.isError) return <StorePage slug={slug}><div className="p-4"><ErrorState error={order.error} onRetry={() => void order.refetch()} /></div></StorePage>
  const o = order.data
  const wa = o.shop.whatsapp ? toWaMeLink(o.shop.whatsapp, tp('order.waText', { no: o.order_no, total: formatINR(o.total), shop: o.shop.name })) : null
  const canCancel = o.confirmation_status === 'pending' && o.payment_claim_status === 'none' && o.status === 'new'
  const badge = payBadge(o)

  return (
    <StorePage slug={slug} className="gap-5 px-5 pb-10 pt-8">
      <div className="flex flex-col gap-1">
        <h1 className="font-display text-3xl tracking-[-0.6px]">{tp('order.no', { no: o.order_no })}</h1>
        <p className="text-sm text-muted">{formatDateTime(o.created_at)}</p>
      </div>
      <StatusTimeline order={o} />
      {o.decline_reason && <p className="rounded-xl bg-surface-2 p-3">{o.decline_reason}</p>}
      <section aria-labelledby="order-items" className="flex flex-col gap-3">
        <h2 id="order-items" className="text-base font-semibold">{tp('order.itemsTitle')}</h2>
        <ul className={`${card} divide-y divide-border`}>
          {o.items.map((i, n) => (
            <li key={n} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span aria-hidden className="grid h-12 w-12 shrink-0 place-items-center rounded-lg bg-surface-2 text-lg font-semibold text-muted">{i.product_name.slice(0, 1).toUpperCase()}</span>
              <span className="min-w-0 flex-1">
                <span className="block break-words font-medium">{i.product_name}</span>
                <span className="line-clamp-2 text-[13px] text-muted">{i.qty} × {i.variant_name || formatINR(i.unit_price)}</span>
              </span>
              <span className="text-[15px] font-bold">{formatINR(i.unit_price * i.qty)}</span>
            </li>
          ))}
        </ul>
      </section>
      <section aria-labelledby="order-pay" className="flex flex-col gap-3">
        <h2 id="order-pay" className="text-base font-semibold">{tp('order.paymentTitle')}</h2>
        <dl className={`${card} flex flex-col gap-3`}>
          <Row label={tp('order.method')}>{methodLabel(o)}</Row>
          <Row label={tp('order.status')}><span className={`inline-block rounded-md px-2 py-0.5 text-xs font-medium ${badge.cls}`}>{badge.text}</span></Row>
          <Row label={tp('cart.subtotal')} divider>{formatINR(o.breakdown.subtotal)}</Row>
          {o.breakdown.offer_savings > 0 && <Row label={tp('cart.savings')}><span className="text-success-ink">-{formatINR(o.breakdown.offer_savings)}</span></Row>}
          <Row label={tp('cart.delivery')}>{o.breakdown.delivery_fee === 0 ? tp('cart.free') : formatINR(o.breakdown.delivery_fee)}</Row>
          <div className="flex items-baseline justify-between gap-3 border-t border-border pt-3">
            <dt className="text-[17px] font-semibold">{tp('cart.total')}</dt>
            <dd className="text-[22px] font-semibold tracking-[-0.5px]">{formatINR(o.total)}</dd>
          </div>
        </dl>
        <p className="text-sm text-muted">
          {o.fulfilment === 'delivery' ? tp('checkout.delivery') : tp('checkout.pickup')}
          {o.address ? `: ${[o.address.line1, o.address.city, o.address.pincode].join(', ')}` : ''}
          {o.requested_for ? ` · ${tp('order.when')} ${formatDate(o.requested_for)}` : ''}
        </p>
      </section>
      <PaymentPanel order={o} slug={slug} />
      {(wa || canCancel) && (
        <div className="flex gap-3">
          {wa && <a href={wa} target="_blank" rel="noreferrer" className={outline}>{tp('order.help')}</a>}
          {canCancel && <button type="button" className={`${outline} text-danger-ink`} onClick={() => setAsking(true)}>{tp('order.cancelBtn')}</button>}
        </div>
      )}
      <Link to={storefrontPath(slug, 'orders')} className="inline-flex min-h-11 items-center justify-center font-medium underline underline-offset-4">{tp('orders.title')}</Link>
      <ConfirmDialog
        open={asking}
        title={tp('order.cancelTitle')}
        message={tp('order.cancelBody')}
        confirmLabel={tp('order.cancel')}
        destructive
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate(o.id, { onSuccess: () => setAsking(false) })}
        onCancel={() => setAsking(false)}
      />
    </StorePage>
  )
}
