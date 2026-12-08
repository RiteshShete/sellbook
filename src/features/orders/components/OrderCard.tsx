import { Link } from 'react-router-dom'
import { formatDate } from '../../../lib/dates'
import { pluralize } from '../../../lib/format'
import { formatINR } from '../../../lib/money'
import { paymentState } from '../pipeline'
import type { OrderListRow } from '../schemas'
import { DueBadge, PaymentBadge, StatusBadge } from './OrderBadges'

/** One row of the Orders list (Figma 843:618): number avatar, name, "3 items · 1.5 kg" + pills, amount over date. */
export function OrderCard({ order, showStatus = false }: { order: OrderListRow; showStatus?: boolean }) {
  const unpaid = paymentState(order).payment_status !== 'paid'
  return (
    <li>
      <Link to={`/orders/${order.id}`} className="flex min-h-16 items-center gap-2 p-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-avatar-peach text-[16.364px] leading-[20.945px] font-semibold text-text">
          {order.order_no}
        </span>
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-base leading-[25.6px] font-medium">{order.customer_name}</span>
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-sm text-muted">
              {pluralize(order.units, 'item')}
              {order.weight.text && ` · ${order.weight.text}`}
            </span>
            {showStatus && <StatusBadge status={order.status} />}
            {unpaid ? (
              // Figma: outlined, px-12, danger red (the shared outline badge is px-8 and the darker red).
              <span className="inline-flex items-center rounded-full border border-danger px-3 py-0.5 text-[13px] leading-[18.571px] font-medium text-danger">
                Not Paid
              </span>
            ) : (
              <PaymentBadge order={order} />
            )}
            <DueBadge order={order} />
          </div>
        </div>
        <div className="flex shrink-0 flex-col items-end whitespace-nowrap">
          <span
            className={`text-[22px] leading-6 font-semibold tracking-[-0.5px] ${unpaid ? 'text-danger' : 'text-text'}`}
          >
            {formatINR(order.total)}
          </span>
          <span className="text-sm text-muted">{formatDate(order.order_date)}</span>
        </div>
      </Link>
    </li>
  )
}
