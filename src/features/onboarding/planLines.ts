import { pluralize } from '../../lib/format'
import { TIER_LABEL, daysLeft, type Plan } from '../plan/schemas'
import { fill, type OnbKey } from './i18n'

type T = (key: OnbKey, values?: Record<string, string | number>) => string

/**
 * Two plain lines about the plan for a new owner ("Free trial: 12 days left." / "Up to 10 orders and 5 products
 * during the trial."). Null when the plan has ended: the plan banners already say what to do then.
 */
export function planLines(
  plan: Plan,
  now: Date,
  t: T,
): { headline: string; limits: string } | null {
  if (plan.status !== 'trial' && plan.status !== 'active') return null
  const days = daysLeft(plan.ends_at, now)
  const headline =
    plan.status === 'trial'
      ? t('plan.trial', { days: pluralize(days ?? 0, 'day') })
      : t('plan.paid', { plan: plan.tier ? TIER_LABEL[plan.tier] : '' })
  const { orders, products, orders_scope } = plan.limits
  const values = { orders: orders ?? t('plan.any'), products: products ?? t('plan.any') }
  const limits = fill(
    orders_scope === 'month' ? t('plan.limits.month') : t('plan.limits.total'),
    values,
  )
  return { headline, limits }
}
