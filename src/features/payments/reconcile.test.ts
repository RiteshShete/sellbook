import { describe, expect, it } from 'vitest'
import { reconcile, type PendingOrder } from '../../../supabase/functions/_pay/reconcile'
import { SimulatorLedger, createSimulator } from '../../../supabase/functions/_pay/simulator'
import type { ConfirmArgs, Credentials, Deps, ProviderStatus } from '../../../supabase/functions/_pay/types'

const NOW = Date.UTC(2026, 11, 5, 10, 0, 0)
const order: PendingOrder = { orderId: 'o1', ownerId: 's1', provider: 'simulator', totalPaise: 15000, refs: ['sbold00000001', 'sbnew00000002'] }
const paid = (ref: string, over: Partial<ProviderStatus> = {}): ProviderStatus => ({
  state: 'paid', orderRef: ref, amountPaise: 15000, currency: 'INR', txnId: 'TX1', paidAt: new Date(NOW - 60_000).toISOString(), ...over,
})
const pending = (ref: string): ProviderStatus => ({ state: 'pending', orderRef: ref, amountPaise: 15000, currency: 'INR', txnId: null, paidAt: null })

function setup(creds: Credentials | null = { provider: 'simulator', merchantRef: 'M', secret: 'secret-key-1', mode: 'test', enabled: true }) {
  const ledger = new SimulatorLedger()
  const confirmed: ConfirmArgs[] = []
  const deps: Deps = {
    adapter: (p) => (p === 'simulator' ? createSimulator(ledger) : null),
    lookupOrder: async () => null,
    credentials: async () => creds,
    confirm: async (a) => (confirmed.push(a), { ok: true, reason: 'paid' }),
    now: () => NOW,
  }
  return { ledger, confirmed, deps }
}

describe('reconcile', () => {
  it('confirms an order the provider says is paid, even on an older attempt (a late payment)', async () => {
    const { ledger, confirmed, deps } = setup()
    ledger.orders.set('sbnew00000002', pending('sbnew00000002'))
    ledger.orders.set('sbold00000001', paid('sbold00000001'))
    expect(await reconcile(deps, [order])).toEqual({ checked: 1, confirmed: 1, failed: 0 })
    expect(confirmed[0]).toMatchObject({ orderId: 'o1', eventId: 'reconcile:sbold00000001', amount: '150.00', txnId: 'TX1' })
  })
  it('confirms nothing while the provider says pending, or for the wrong amount', async () => {
    const { ledger, confirmed, deps } = setup()
    ledger.orders.set('sbnew00000002', pending('sbnew00000002'))
    ledger.orders.set('sbold00000001', paid('sbold00000001', { amountPaise: 100 }))
    expect(await reconcile(deps, [order])).toEqual({ checked: 1, confirmed: 0, failed: 0 })
    expect(confirmed).toEqual([])
  })
  it('counts an unreachable provider as failed and keeps going', async () => {
    const { ledger, confirmed, deps } = setup()
    ledger.orders.set('sbold00000001', paid('sbold00000001')) // the newer reference is unknown to the provider: it throws
    expect(await reconcile(deps, [order])).toEqual({ checked: 1, confirmed: 1, failed: 1 })
    expect(confirmed).toHaveLength(1)
  })
  it('skips shops whose gateway is off or gone', async () => {
    expect(await reconcile(setup(null).deps, [order])).toEqual({ checked: 0, confirmed: 0, failed: 0 })
    const off = setup({ provider: 'simulator', merchantRef: 'M', secret: 'secret-key-1', mode: 'test', enabled: false })
    expect(await reconcile(off.deps, [order])).toEqual({ checked: 0, confirmed: 0, failed: 0 })
  })
})
