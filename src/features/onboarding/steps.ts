import { missingForPublish, type ChecklistInput } from '../shop/checklist'
import type { Shop } from '../shop/schemas'

export type StepId = 'pay' | 'product' | 'whatsapp' | 'email' | 'look' | 'publish' | 'order'

export interface OnboardingInput extends Omit<ChecklistInput, 'shop'> {
  shop: Pick<Shop, 'whatsapp' | 'pay_upi' | 'pay_cod' | 'theme' | 'is_published'>
  /** Orders counted by the plan (my_plan usage); only used for the optional "first order" step. */
  ordersUsed: number
}

export interface OnboardingStep {
  id: StepId
  done: boolean
  /** Optional steps never block "all done". */
  optional: boolean
  /** Where the owner fixes it. */
  to: string
}

/**
 * The owner's set-up steps in the order to do them. Everything is derived from data the app already loads, and
 * the required ones reuse the publish rules (`missingForPublish`), so this can never disagree with Publish.
 */
export function onboardingSteps(i: OnboardingInput): OnboardingStep[] {
  const missing = missingForPublish({ ...i, shop: i.shop })
  const shopPage = '/catalog?view=shop'
  return [
    { id: 'pay', done: !missing.includes('payment_method'), optional: false, to: '/settings' },
    {
      id: 'product',
      done: !missing.includes('available_variant'),
      optional: false,
      to: '/catalog/new',
    },
    { id: 'whatsapp', done: !missing.includes('whatsapp'), optional: false, to: shopPage },
    { id: 'email', done: !missing.includes('recovery_email'), optional: false, to: '/account' },
    { id: 'look', done: i.shop.theme !== null, optional: true, to: shopPage },
    { id: 'publish', done: i.shop.is_published, optional: false, to: shopPage },
    { id: 'order', done: i.ordersUsed > 0, optional: true, to: '/orders/new' },
  ]
}

/** Required steps only, so the bar reaches 100% when the owner can take orders. */
export function progress(steps: OnboardingStep[]): {
  done: number
  total: number
  complete: boolean
  next: OnboardingStep | null
} {
  const required = steps.filter((s) => !s.optional)
  const done = required.filter((s) => s.done).length
  return {
    done,
    total: required.length,
    complete: done === required.length,
    next: required.find((s) => !s.done) ?? null,
  }
}
