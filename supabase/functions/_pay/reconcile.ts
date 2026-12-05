import { paiseToRupees } from './crypto.ts'
import { decideConfirmation } from './decide.ts'
import type { Deps, ProviderId } from './types.ts'

export interface PendingOrder {
  orderId: string
  ownerId: string
  provider: ProviderId
  totalPaise: number
  /** Every reference ever given to the provider for this order, oldest first. */
  refs: string[]
}

export interface ReconcileResult {
  checked: number
  confirmed: number
  failed: number
}

/**
 * The catch-up for missed notifications: for each unpaid online order ask the PROVIDER about each of its references (newest first)
 * and confirm on the first one that is paid, with the same checks as a notification. Nothing here trusts a caller's claim.
 * A provider that cannot be reached counts as failed and is simply tried again at the next run.
 */
export async function reconcile(deps: Deps, orders: PendingOrder[]): Promise<ReconcileResult> {
  const result: ReconcileResult = { checked: 0, confirmed: 0, failed: 0 }
  for (const order of orders) {
    const creds = await deps.credentials(order.ownerId)
    const adapter = deps.adapter(order.provider)
    if (!creds || !creds.enabled || creds.provider !== order.provider || !adapter) continue
    result.checked++
    for (const ref of [...order.refs].reverse()) {
      let status
      try {
        status = await adapter.fetchStatus(ref, creds)
      } catch {
        result.failed++
        continue
      }
      const d = decideConfirmation({ orderId: order.orderId, ownerId: order.ownerId, provider: order.provider, totalPaise: order.totalPaise }, ref, status, deps.now())
      if (!d.ok) continue
      const r = await deps.confirm({
        orderId: order.orderId, provider: order.provider, eventId: `reconcile:${ref}`, txnId: d.txnId,
        amount: paiseToRupees(status.amountPaise), currency: status.currency, paidAt: d.paidAt,
      })
      if (r.ok) result.confirmed++
      break
    }
  }
  return result
}
