import { useState } from 'react'
import { Button } from '../../../components/ui'
import type { Order } from '../../orders/schemas'
import { useSettings } from '../../settings/hooks/useSettings'
import { useBillState } from '../hooks/useBills'
import { billFileName, formatBillNo } from '../schemas'
import { BillRevisions } from './BillRevisions'

/** "Revisions (n)" for the bottom row of the order screen; nothing until the order has a bill. */
export function BillRevisionsButton({ order }: { order: Pick<Order, 'id' | 'bill_prefix'> }) {
  const state = useBillState(order.id)
  const settings = useSettings()
  const [open, setOpen] = useState(false)
  const bills = state.data?.bills ?? []
  const latest = bills[0]
  if (!latest || !settings.data) return null
  // The prefix the bill was printed with (B6), not today's Settings value.
  const prefix = order.bill_prefix ?? settings.data.bill_prefix
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        Revisions ({bills.length})
      </Button>
      <BillRevisions
        open={open}
        onClose={() => setOpen(false)}
        bills={bills}
        billNo={formatBillNo(prefix, latest.bill_no)}
        fileName={billFileName(prefix, latest.bill_no)}
      />
    </>
  )
}
