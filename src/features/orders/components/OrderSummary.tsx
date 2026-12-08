import { Handbag } from '@phosphor-icons/react'
import { MessageCircle, Phone } from 'lucide-react'
import { Link } from 'react-router-dom'
import { formatDate } from '../../../lib/dates'
import { formatPhone } from '../../../lib/format'
import { formatTotals, sumLines } from '../../../lib/measure'
import { formatINR } from '../../../lib/money'
import { toTelLink, toWaMeLink } from '../../../lib/phone'
import { itemSize, itemVariantLabel, type OrderWithItems } from '../schemas'
import { DueBadge, PaymentBadge, StatusBadge } from './OrderBadges'

const contactLink =
  'inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-border-strong bg-surface px-4 text-sm font-medium'

/**
 * Under the customer name in the page header: tap to call, WhatsApp, or a quiet "Add phone" link
 * to Edit when there is no number.
 */
function CustomerContact({ order }: { order: OrderWithItems }) {
  if (!order.customer_phone) {
    return (
      <p>
        <Link
          to={`/orders/${order.id}/edit`}
          className="inline-flex min-h-11 items-center text-sm text-muted underline underline-offset-4"
        >
          Add phone
        </Link>
      </p>
    )
  }
  const wa = toWaMeLink(order.customer_phone)
  return (
    <div className="flex gap-3">
      <a href={toTelLink(order.customer_phone)} className={contactLink}>
        <Phone className="h-5 w-5" aria-hidden="true" />
        <span className="tabular-nums">{formatPhone(order.customer_phone)}</span>
      </a>
      {wa && (
        <a href={wa} target="_blank" rel="noreferrer" className={`${contactLink} min-w-0 flex-1`}>
          <MessageCircle className="h-5 w-5" aria-hidden="true" /> WhatsApp
        </a>
      )}
    </div>
  )
}

/** Status, payment and due pills: shown under the customer name in the page header (Figma 843:349). */
export function OrderPills({ order }: { order: OrderWithItems }) {
  return (
    <span className="flex flex-wrap gap-1.5">
      <StatusBadge status={order.status} />
      <PaymentBadge order={order} />
      <DueBadge order={order} />
    </span>
  )
}

/** Read-only view of an order: status pills, ID and dates, contact, items, totals. The customer name is the page heading. */
export function OrderSummary({ order }: { order: OrderWithItems }) {
  // e.g. "3.25 kg"; lines without a size are left out here (they show as items above).
  const totals = sumLines(order.items.map((i) => ({ quantity: i.quantity, size: itemSize(i) })))
  const weight = formatTotals({ ...totals, unsized: 0 }).join(' + ')
  const weightLabel = totals.ml === 0 && totals.pieces === 0 ? 'Total weight' : 'Total size'
  return (
    <div className="flex flex-col gap-4">
      <dl className="grid grid-cols-3 text-sm">
        <div>
          <dt className="text-muted">ID</dt>
          <dd>{order.order_no}</dd>
        </div>
        <div>
          <dt className="text-muted">Ordered</dt>
          <dd>{formatDate(order.order_date)}</dd>
        </div>
        <div>
          <dt className="text-muted">Due</dt>
          <dd>{order.due_date ? formatDate(order.due_date) : '—'}</dd>
        </div>
      </dl>

      <CustomerContact order={order} />

      <h2 className="flex items-center gap-2.5 font-medium text-body">
        <Handbag size={24} aria-hidden="true" />
        Order Summary
      </h2>
      <section className="-mt-1 overflow-hidden rounded-2xl border border-border bg-surface">
        {order.items.length === 0 ? (
          <p className="p-4 text-sm text-muted">No items yet. Edit the order to add some.</p>
        ) : (
          <ul>
            {order.items.map((i) => (
              <li key={i.id} className="flex items-center justify-between gap-3 px-4 py-[9px]">
                <span className="min-w-0">
                  {i.product_name}
                  <span className="block text-sm text-muted">{itemVariantLabel(i)}</span>
                </span>
                <span className="shrink-0 text-right">
                  <span className="block text-sm text-muted">
                    {i.quantity} × {formatINR(i.unit_price)}
                  </span>
                  <span className="block font-semibold">{formatINR(i.line_total)}</span>
                </span>
              </li>
            ))}
          </ul>
        )}
        <dl className="flex flex-col border-t border-total-line bg-total-bg px-4 py-3 text-sm">
          {order.discount > 0 && (
            <div className="flex justify-between">
              <dt className="text-muted">Discount</dt>
              <dd>− {formatINR(order.discount)}</dd>
            </div>
          )}
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatINR(order.total)}</dd>
          </div>
          {weight && (
            <div className="flex justify-between">
              <dt className="text-muted">{weightLabel}</dt>
              <dd className="tabular-nums">{weight}</dd>
            </div>
          )}
        </dl>
      </section>

      {order.notes && (
        <section className="rounded-2xl bg-surface-2 p-4 text-sm whitespace-pre-wrap">
          {order.notes}
        </section>
      )}
    </div>
  )
}
