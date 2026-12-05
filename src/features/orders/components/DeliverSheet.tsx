import { useState } from 'react'
import { ActionButton, BottomSheet, Button } from '../../../components/ui'
import { formatINR } from '../../../lib/money'
import { draftCharges } from '../adjustCharges'
import { useDeliver } from '../hooks/useOrderActions'
import type { Order } from '../schemas'
import { AdjustCharges } from './AdjustCharges'

const CHOICES = [
  { label: 'Paid cash', paid: { payment_status: 'paid', payment_mode: 'cash' } },
  { label: 'Paid online', paid: { payment_status: 'paid', payment_mode: 'online' } },
  { label: 'Not paid yet', paid: null },
] as const

type DeliverOrder = Pick<
  Order,
  'id' | 'order_no' | 'customer_name' | 'total' | 'discount' | 'delivery_fee' | 'version_no' | 'status'
>

/** Delivering an unpaid order: record what happened with the money in the same tap, optionally correcting the charges. */
export function DeliverSheet({
  order,
  open,
  onClose,
}: {
  order: DeliverOrder
  open: boolean
  onClose: () => void
}) {
  const deliver = useDeliver()
  const [fee, setFee] = useState('')
  const [discount, setDiscount] = useState('')
  const draft = draftCharges(order, fee, discount)
  const close = () => {
    setFee('')
    setDiscount('')
    onClose()
  }
  const pick = (paid: (typeof CHOICES)[number]['paid']) => {
    if (!draft.ok) return
    close()
    const adjusted = draft.changed
    deliver.mutate({
      order,
      paid,
      charges: adjusted ? draft.charges : undefined,
      before: adjusted ? { delivery_fee: order.delivery_fee ?? 0, discount: order.discount } : undefined,
    })
  }

  return (
    <BottomSheet
      open={open}
      onClose={close}
      title={`Deliver #${order.order_no} · ${order.customer_name}`}
    >
      <p className="mb-3 text-sm text-muted">
        Collect {formatINR(draft.ok ? draft.total : order.total)}. Payment?
      </p>
      <AdjustCharges
        deliveryFee={order.delivery_fee ?? 0}
        fee={fee}
        discount={discount}
        onFee={setFee}
        onDiscount={setDiscount}
        draft={draft}
      />
      <ul className="flex flex-col gap-2">
        {CHOICES.map((c) => (
          <li key={c.label}>
            {c.paid ? (
              <ActionButton
                kind="paid"
                block
                className="min-h-12 justify-start"
                disabled={!draft.ok}
                onClick={() => pick(c.paid)}
              >
                {c.label}
              </ActionButton>
            ) : (
              <Button
                variant="secondary"
                block
                className="min-h-12 justify-start"
                disabled={!draft.ok}
                onClick={() => pick(null)}
              >
                {c.label}
              </Button>
            )}
          </li>
        ))}
      </ul>
    </BottomSheet>
  )
}
