import { beforeEach, describe, expect, it } from 'vitest'
import { paiseToRupees } from '../../../supabase/functions/_pay/crypto'
import { decideConfirmation } from '../../../supabase/functions/_pay/decide'
import { handleWebhook } from '../../../supabase/functions/_pay/handler'
import { SimulatorLedger, createSimulator, signSimulatorBody } from '../../../supabase/functions/_pay/simulator'
import type { ConfirmArgs, Credentials, Deps, OrderToPay, ProviderStatus } from '../../../supabase/functions/_pay/types'

const NOW = Date.UTC(2026, 11, 5, 10, 0, 0)
const SECRET = 'shop-secret-key-123'
const ORDER: OrderToPay = { orderId: 'o-1', ownerId: 'shop-1', provider: 'simulator', totalPaise: 15050 }
const paid = (over: Partial<ProviderStatus> = {}): ProviderStatus => ({
  state: 'paid', orderRef: 'sb-ref-0001', amountPaise: 15050, currency: 'INR', txnId: 'TXN123', paidAt: new Date(NOW - 60_000).toISOString(), ...over,
})

describe('paiseToRupees', () => {
  it('formats integer paise without float maths', () => {
    expect([paiseToRupees(15050), paiseToRupees(5), paiseToRupees(100), paiseToRupees(0)]).toEqual(['150.50', '0.05', '1.00', '0.00'])
  })
})

describe('decideConfirmation', () => {
  it('accepts a status that matches in every field', () => {
    expect(decideConfirmation(ORDER, 'sb-ref-0001', paid(), NOW)).toMatchObject({ ok: true, txnId: 'TXN123' })
  })
  it.each([
    ['another order', paid({ orderRef: 'other' }), 'order_ref_mismatch'],
    ['not paid yet', paid({ state: 'pending' }), 'not_paid_yet'],
    ['failed', paid({ state: 'failed' }), 'payment_failed'],
    ['wrong currency', paid({ currency: 'USD' }), 'wrong_currency'],
    ['a different amount', paid({ amountPaise: 15049 }), 'amount_mismatch'],
    ['a fractional paise amount', paid({ amountPaise: 15050.5 }), 'amount_mismatch'],
    ['no transaction id', paid({ txnId: '  ' }), 'no_transaction_id'],
    ['no paid time', paid({ paidAt: null }), 'no_paid_time'],
    ['a paid time in the future', paid({ paidAt: new Date(NOW + 3_600_000).toISOString() }), 'paid_time_out_of_range'],
    ['a paid time days ago', paid({ paidAt: new Date(NOW - 3 * 86_400_000).toISOString() }), 'paid_time_out_of_range'],
  ])('refuses %s', (_name, status, reason) => {
    expect(decideConfirmation(ORDER, 'sb-ref-0001', status, NOW)).toEqual({ ok: false, reason })
  })
})

describe('handleWebhook (simulator provider)', () => {
  let ledger: SimulatorLedger
  let confirmed: ConfirmArgs[]
  let creds: Credentials | null
  let deps: Deps
  const body = JSON.stringify({ event_id: 'ev-1', order_ref: 'sb-ref-0001' })
  const signed = async (b = body, t = NOW / 1000, secret = SECRET) => ({ 'x-sim-signature': await signSimulatorBody(secret, b, t) })

  beforeEach(() => {
    ledger = new SimulatorLedger()
    ledger.orders.set('sb-ref-0001', paid())
    confirmed = []
    creds = { provider: 'simulator', merchantRef: 'M1', secret: SECRET, mode: 'test', enabled: true }
    deps = {
      adapter: (p) => (p === 'simulator' ? createSimulator(ledger) : null),
      lookupOrder: async (ref) => (ref === 'sb-ref-0001' ? ORDER : null),
      credentials: async () => creds,
      confirm: async (a) => {
        confirmed.push(a)
        return { ok: true, reason: 'paid' }
      },
      now: () => NOW,
    }
  })

  it('confirms a signed notification once the provider itself says paid', async () => {
    const r = await handleWebhook(deps, 'simulator', await signed(), body)
    expect(r).toEqual({ status: 200, body: 'ok' })
    expect(confirmed).toEqual([
      { orderId: 'o-1', provider: 'simulator', eventId: 'ev-1', txnId: 'TXN123', amount: '150.50', currency: 'INR', paidAt: new Date(NOW - 60_000).toISOString() },
    ])
  })
  it('rejects a wrong signature, a wrong secret and a tampered body, and confirms nothing', async () => {
    expect((await handleWebhook(deps, 'simulator', { 'x-sim-signature': 'nope' }, body)).status).toBe(401)
    expect((await handleWebhook(deps, 'simulator', await signed(body, NOW / 1000, 'other-secret-key'), body)).status).toBe(401)
    const tampered = JSON.stringify({ event_id: 'ev-1', order_ref: 'sb-ref-0001', extra: 1 })
    expect((await handleWebhook(deps, 'simulator', await signed(), tampered)).status).toBe(401)
    expect(confirmed).toEqual([])
  })
  it('rejects a stale or future timestamp (replay protection)', async () => {
    expect((await handleWebhook(deps, 'simulator', await signed(body, NOW / 1000 - 600), body)).status).toBe(401)
    expect((await handleWebhook(deps, 'simulator', await signed(body, NOW / 1000 + 600), body)).status).toBe(401)
  })
  it('does not believe the notification: a signed "paid" message with an unpaid provider status confirms nothing', async () => {
    ledger.orders.set('sb-ref-0001', paid({ state: 'pending' }))
    expect(await handleWebhook(deps, 'simulator', await signed(), body)).toEqual({ status: 200, body: 'ignored: not_paid_yet' })
    expect(confirmed).toEqual([])
  })
  it('refuses a paid status for the wrong amount', async () => {
    ledger.orders.set('sb-ref-0001', paid({ amountPaise: 100 }))
    expect((await handleWebhook(deps, 'simulator', await signed(), body)).body).toBe('ignored: amount_mismatch')
    expect(confirmed).toEqual([])
  })
  it('asks the provider to retry when it cannot be reached', async () => {
    ledger.orders.delete('sb-ref-0001')
    expect((await handleWebhook(deps, 'simulator', await signed(), body)).status).toBe(503)
  })
  it('ignores unknown providers and orders, bad bodies, and shops whose gateway is off', async () => {
    expect((await handleWebhook(deps, 'paytm', {}, body)).status).toBe(404)
    expect((await handleWebhook(deps, 'simulator', {}, '{"event_id":"x","order_ref":"nope"}')).status).toBe(404)
    expect((await handleWebhook(deps, 'simulator', {}, 'not json')).status).toBe(400)
    creds = { ...(creds as Credentials), enabled: false }
    expect((await handleWebhook(deps, 'simulator', await signed(), body)).status).toBe(404)
    creds = null
    expect((await handleWebhook(deps, 'simulator', await signed(), body)).status).toBe(404)
    expect(confirmed).toEqual([])
  })
  it('reports the database refusal without pretending it worked', async () => {
    deps.confirm = async () => ({ ok: false, reason: 'already_paid' })
    expect((await handleWebhook(deps, 'simulator', await signed(), body)).body).toBe('not confirmed: already_paid')
  })
})
