import { describe, expect, it } from 'vitest'
import { DICTIONARIES, fill, type OnbKey } from './i18n'
import { planLines } from './planLines'
import type { Plan } from '../plan/schemas'

const t = (k: OnbKey, v?: Record<string, string | number>) => fill(DICTIONARIES.en[k], v)
const now = new Date('2026-11-30T00:00:00Z')
const plan = (p: Partial<Plan>): Plan =>
  ({
    tier: 'trial',
    status: 'trial',
    ends_at: '2026-12-12T00:00:00Z',
    limits: { orders: 10, orders_scope: 'total', products: 5 },
    usage: { orders: 0, products: 0 },
    ...p,
  }) as Plan

describe('planLines', () => {
  it('explains the trial', () => {
    expect(planLines(plan({}), now, t)).toEqual({
      headline: 'Free trial: 12 days left.',
      limits: 'Up to 10 orders and 5 products during the trial.',
    })
  })
  it('says "any number of" for an unlimited limit, and names a paid plan', () => {
    const p = plan({
      tier: 'pro',
      status: 'active',
      limits: { orders: 500, orders_scope: 'month', products: null },
    })
    expect(planLines(p, now, t)).toEqual({
      headline: 'Pro plan.',
      limits: 'Up to 500 orders a month and any number of products.',
    })
  })
  it('stays quiet once the plan has ended', () => {
    expect(planLines(plan({ status: 'locked' }), now, t)).toBeNull()
  })
})
