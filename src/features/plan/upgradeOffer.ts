import type { Plan } from './schemas'

export interface UpgradeOffer {
  /** The plan to suggest. */
  to: 'base' | 'pro'
  /** The plan the shop is on now, as the banner words it. */
  from: 'free' | 'base'
}

/** Same threshold as the plan notice: the banner says "filling up", so it only appears once the limit is near. */
const NEAR = 0.8

/** Which upgrade to suggest in the account menu, or null (Pro, an ended plan, or plenty of room left). */
export function upgradeOffer(plan: Plan): UpgradeOffer | null {
  if (plan.status !== 'trial' && plan.status !== 'active') return null
  if (plan.tier !== 'trial' && plan.tier !== 'base') return null
  const { orders, products } = plan.limits
  const filling =
    (orders !== null && plan.usage.orders >= orders * NEAR) ||
    (products !== null && plan.usage.products >= products * NEAR)
  if (!filling) return null
  return plan.tier === 'trial' ? { to: 'base', from: 'free' } : { to: 'pro', from: 'base' }
}
