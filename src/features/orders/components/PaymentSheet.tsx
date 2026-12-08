import { Fragment, useState } from 'react'
import { BottomSheet } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { useOrderBusy, useSetPayment } from '../hooks/useOrderActions'
import { paymentLabel, paymentState, type PaymentState } from '../pipeline'
import type { Order } from '../schemas'
import { DeliverSheet } from './DeliverSheet'

const OPTIONS: PaymentState[] = [
  { payment_status: 'paid', payment_mode: 'online' },
  { payment_status: 'paid', payment_mode: 'cash' },
  { payment_status: 'pending', payment_mode: null },
]

const same = (a: PaymentState, b: PaymentState) =>
  a.payment_status === b.payment_status && a.payment_mode === b.payment_mode

export interface PaymentSheetProps {
  order: Pick<
    Order,
    'id' | 'order_no' | 'version_no' | 'total' | 'payment_status' | 'payment_mode'
  > &
    Partial<Pick<Order, 'customer_name' | 'discount' | 'delivery_fee' | 'status'>>
  open: boolean
  onClose: () => void
}

/** Mark paid (online / cash) or back to not paid. The app never verifies payments. */
export function PaymentSheet({ order, open, onClose }: PaymentSheetProps) {
  const setPayment = useSetPayment()
  const busy = useOrderBusy(order.id)
  const current = paymentState(order)
  const [deliverOpen, setDeliverOpen] = useState(false)
  // Charges can still be corrected while the order is ready and unpaid: that happens in the hand-over sheet (paid orders are locked).
  const canAdjust =
    order.status === 'ready' &&
    order.payment_status === 'pending' &&
    order.customer_name !== undefined &&
    order.discount !== undefined

  function choose(to: PaymentState) {
    onClose()
    if (!same(to, current)) setPayment.mutate({ order, from: current, to })
  }

  return (
    <>
      <BottomSheet
        open={open}
        onClose={onClose}
        title={`Payment · #${order.order_no}`}
        heading="Payment"
      >
        {/* Figma 843:917: the Modal body is p-5; -mt-2 makes the top padding 12. */}
        <div className="-mt-2 flex flex-col">
          <p className="flex justify-between text-sm text-muted">
            <span>Total Payment:</span>
            <span>{formatINR(order.total)}</span>
          </p>
          {/* Two buttons a row (paid online, paid cash / not paid), 8 apart; the chosen one gets the ink border. */}
          <ul className="flex flex-wrap gap-2 pt-3">
            {OPTIONS.map((o) => {
              const selected = same(o, current)
              return (
                <Fragment key={paymentLabel(o)}>
                  {canAdjust && o.payment_status === 'pending' && (
                    <li className="min-w-[calc(50%-4px)] flex-1">
                      <button
                        type="button"
                        onClick={() => {
                          onClose()
                          setDeliverOpen(true)
                        }}
                        disabled={busy}
                        className="flex min-h-12 w-full items-center justify-center rounded-xl border border-border bg-surface px-4 py-3 text-center font-medium"
                      >
                        Adjust Charges
                      </button>
                    </li>
                  )}
                  <li className="min-w-[calc(50%-4px)] flex-1">
                    <button
                      type="button"
                      onClick={() => choose(o)}
                      disabled={busy}
                      aria-pressed={selected}
                      className={`flex min-h-12 w-full items-center justify-center rounded-xl border px-4 py-3 text-center font-medium ${selected ? 'border-text bg-surface-strong' : 'border-border bg-surface'}`}
                    >
                      {paymentLabel(o)}
                    </button>
                  </li>
                </Fragment>
              )
            })}
          </ul>
        </div>
      </BottomSheet>
      {canAdjust && (
        <DeliverSheet
          order={{
            ...order,
            customer_name: order.customer_name ?? '',
            discount: order.discount ?? 0,
            status: 'ready',
          }}
          open={deliverOpen}
          onClose={() => setDeliverOpen(false)}
        />
      )}
    </>
  )
}
