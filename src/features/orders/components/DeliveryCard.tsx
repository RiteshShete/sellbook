import { MapPin, Phone } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatedActionButton } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { toTelLink } from '../../../lib/phone'
import { DueBadge, PaymentBadge } from './OrderBadges'
import { addressText, advanceInfo, isCustomerOrder, mapsLink } from '../customerOrders'
import { useDeliver, useOrderBusy } from '../hooks/useOrderActions'
import type { OrderListRow } from '../schemas'
import { DeliverSheet } from './DeliverSheet'

const ICON_BUTTON =
  'inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-border-strong'

/**
 * One ready order (Figma "Today" hand-over row): number avatar, name, payment pill and amount; one row per line;
 * then a call button and Delivered. Unpaid orders ask about the payment in the same step; paid ones are delivered at once.
 */
export function DeliveryCard({ order }: { order: OrderListRow }) {
  const deliver = useDeliver()
  const busy = useOrderBusy(order.id)
  const [sheetOpen, setSheetOpen] = useState(false)
  const paid = order.payment_status === 'paid'

  return (
    <li className="flex flex-col gap-2.5 p-3">
      <Link to={`/orders/${order.id}`} className="flex flex-col gap-2.5">
        <div className="flex items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-avatar-peach text-base font-semibold text-text tabular-nums">
            {order.order_no}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="truncate font-medium">{order.customer_name}</span>
            <span className="flex flex-wrap items-center gap-1.5">
              {paid ? (
                <PaymentBadge order={order} />
              ) : (
                <span className="inline-flex items-center rounded-full border border-danger px-3 py-0.5 text-[13px] font-medium text-danger">
                  Not Paid
                </span>
              )}
              <DueBadge order={order} outline />
            </span>
          </span>
          <span className="shrink-0 text-[22px] leading-6 font-semibold tracking-[-0.5px] tabular-nums">
            {formatINR(order.total)}
          </span>
        </div>
        <div className="flex flex-col gap-2">
          {order.lines.length === 0 ? (
            <p className="text-sm text-muted">No items</p>
          ) : (
            order.lines.map((l, i) => (
              <p key={i} className="flex min-h-5 items-center justify-between gap-3 text-sm">
                <span className="min-w-0 truncate">{l.name}</span>
                <span className="shrink-0 text-muted">{l.meta}</span>
              </p>
            ))
          )}
          <hr className="border-t border-border" />
        </div>
        {isCustomerOrder(order) && (
          <p className="text-sm">
            <span className="font-medium">{order.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}</span>
            {order.delivery_address && `: ${addressText(order.delivery_address)}`}
            {order.payment_method === 'cod' && order.payment_status !== 'paid' && ` · collect ${formatINR(advanceInfo(order)?.balance ?? order.total)}`}
          </p>
        )}
      </Link>
      <div className="flex items-center gap-2">
        {order.delivery_address && (
          <a
            href={mapsLink(order.delivery_address)}
            target="_blank"
            rel="noreferrer"
            aria-label={`Navigate to ${order.customer_name}`}
            className={ICON_BUTTON}
          >
            <MapPin className="h-5 w-5" />
          </a>
        )}
        {order.customer_phone && (
          <a
            href={toTelLink(order.customer_phone)}
            aria-label={`Call ${order.customer_name}`}
            className={`${ICON_BUTTON} w-40 shrink-0 px-4`}
          >
            <Phone className="h-5 w-5" aria-hidden />
            <span className="ml-2 text-sm font-medium">Call</span>
          </a>
        )}
        <AnimatedActionButton
          kind="delivered"
          animation="delivery"
          className="flex-1"
          disabled={busy}
          onAction={() => (paid ? deliver.mutate({ order, paid: null }) : setSheetOpen(true))}
        >
          Delivered
        </AnimatedActionButton>
      </div>
      <DeliverSheet order={order} open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </li>
  )
}
