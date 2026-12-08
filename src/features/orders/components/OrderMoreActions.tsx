import { History, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ActionButton, ConfirmDialog } from '../../../components/ui'
import { BillRevisionsButton } from '../../billing/components/BillRevisionsButton'
import { useCanWrite } from '../../plan/hooks/usePlan'
import { useTrashOrder } from '../hooks/useOrderHistory'
import type { Order } from '../schemas'

/** History link, Revisions (n) and Move to Trash (soft delete with Undo): one bottom row, as in Figma 843:597. */
export function OrderMoreActions({ order }: { order: Pick<Order, 'id' | 'order_no' | 'bill_prefix'> }) {
  const navigate = useNavigate()
  const trash = useTrashOrder()
  const canWrite = useCanWrite()
  const [confirm, setConfirm] = useState(false)

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
      <Link
        to={`/orders/${order.id}/history`}
        className="inline-flex min-h-11 items-center gap-1 rounded-xl border border-border bg-surface px-5 font-medium text-text"
      >
        <History className="h-5 w-5" /> History
      </Link>
      <BillRevisionsButton order={order} />
      <ActionButton
        kind="cancel"
        icon={Trash2}
        className="px-2!"
        disabled={!canWrite}
        onClick={() => setConfirm(true)}
      >
        Move to Trash
      </ActionButton>
      <ConfirmDialog
        open={confirm}
        title={`Move #${order.order_no} to Trash?`}
        message="It disappears from lists and stops counting in sales. You can restore it from Trash."
        confirmLabel="Move to Trash"
        destructive
        busy={trash.isPending}
        onCancel={() => setConfirm(false)}
        onConfirm={() =>
          trash.mutate(order, {
            onSuccess: () => void navigate('/', { replace: true }),
          })
        }
      />
    </div>
  )
}
