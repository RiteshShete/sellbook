import { describe, expect, it } from 'vitest'
import type { Plan } from './schemas'
import { upgradeOffer } from './upgradeOffer'

const plan = (over: Partial<Plan>): Plan =>
  ({
    tier: 'trial',
    status: 'trial',
    limits: { orders: 10, orders_scope: 'total', products: 5 },
    usage: { orders: 0, products: 0 },
    ...over,
  }) as Plan

describe('upgradeOffer', () => {
  it('suggests nothing while there is plenty of room', () => {
    expect(upgradeOffer(plan({}))).toBeNull()
  })
  it('suggests Base to a trial that is filling up', () => {
    expect(upgradeOffer(plan({ usage: { orders: 8, products: 1 } }))).toEqual({
      to: 'base',
      from: 'free',
    })
    expect(upgradeOffer(plan({ usage: { orders: 1, products: 4 } }))).toEqual({
      to: 'base',
      from: 'free',
    })
  })
  it('suggests Pro to a Base shop that is filling up', () => {
    const base = plan({
      tier: 'base',
      status: 'active',
      limits: { orders: 100, orders_scope: 'month', products: 30 },
      usage: { orders: 85, products: 2 },
    })
    expect(upgradeOffer(base)).toEqual({ to: 'pro', from: 'base' })
  })
  it('suggests nothing to Pro or to an ended plan', () => {
    expect(
      upgradeOffer(
        plan({
          tier: 'pro',
          status: 'active',
          limits: { orders: 500, orders_scope: 'month', products: null },
          usage: { orders: 499, products: 9 },
        }),
      ),
    ).toBeNull()
    expect(
      upgradeOffer(plan({ status: 'grace_readonly', usage: { orders: 10, products: 5 } })),
    ).toBeNull()
  })
})
