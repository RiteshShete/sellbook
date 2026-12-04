import { paiseToRupees } from './crypto.ts'
import { decideConfirmation } from './decide.ts'
import type { Deps, ProviderId } from './types.ts'

export interface HandlerResult {
  status: number
  body: string
}

const done = (status: number, body: string): HandlerResult => ({ status, body })

/**
 * One inbound provider notification, in this order, each step able to stop it:
 *   1. find the order from the (untrusted) reference to learn which shop's key to use
 *   2. verify the signature and freshness with that shop's secret
 *   3. ask the PROVIDER for the order's real status (the body is never believed)
 *   4. decide (every field must match), then confirm through the database function, which checks again
 * A bad signature is 401; anything the provider may retry (network trouble) is 503; everything else answers 200 so the
 * provider stops retrying, and the reason is only in the event record.
 */
export async function handleWebhook(deps: Deps, provider: ProviderId, headers: Record<string, string>, rawBody: string): Promise<HandlerResult> {
  const adapter = deps.adapter(provider)
  if (!adapter) return done(404, 'unknown provider')
  const orderRef = adapter.peekOrderRef(rawBody)
  if (!orderRef) return done(400, 'bad request')

  const order = await deps.lookupOrder(orderRef)
  if (!order || order.provider !== provider) return done(404, 'unknown order')
  const creds = await deps.credentials(order.ownerId)
  if (!creds || !creds.enabled || creds.provider !== provider) return done(404, 'gateway is off')

  const nowMs = deps.now()
  const event = await adapter.verifyWebhook(headers, rawBody, creds, nowMs)
  if (!event || event.orderRef !== orderRef) return done(401, 'bad signature')

  let status
  try {
    status = await adapter.fetchStatus(orderRef, creds)
  } catch {
    return done(503, 'provider unreachable') // the provider retries later
  }
  const decision = decideConfirmation(order, orderRef, status, nowMs)
  if (!decision.ok) return done(200, `ignored: ${decision.reason}`)

  const res = await deps.confirm({
    orderId: order.orderId,
    provider,
    eventId: event.eventId,
    txnId: decision.txnId,
    amount: paiseToRupees(status.amountPaise),
    currency: status.currency,
    paidAt: decision.paidAt,
  })
  return done(200, res.ok ? 'ok' : `not confirmed: ${res.reason}`)
}
