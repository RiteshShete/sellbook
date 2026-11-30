import { describe, expect, it } from 'vitest'
import { onboardingSteps, progress, type OnboardingInput } from './steps'

const product = { is_active: true, is_available: true, variants: [{ is_active: true, price: 150 }] }
const base = {
  shop: { whatsapp: null, pay_upi: false, pay_cod: true, theme: null, is_published: false },
  settings: { shop_name: 'Demo', upi_id: null, payee_name: null },
  products: [],
  recoveryEmailVerified: false,
  planStatus: 'trial',
  ordersUsed: 0,
} as unknown as OnboardingInput

const done = (i: OnboardingInput) =>
  Object.fromEntries(onboardingSteps(i).map((s) => [s.id, s.done]))

describe('onboardingSteps', () => {
  it('starts with only the way to pay done (pay on delivery is on by default)', () => {
    expect(done(base)).toEqual({
      pay: true,
      product: false,
      whatsapp: false,
      email: false,
      look: false,
      publish: false,
      order: false,
    })
    expect(progress(onboardingSteps(base))).toMatchObject({ done: 1, total: 5, complete: false })
  })

  it('needs a UPI id AND a payee name when pay on delivery is off', () => {
    const off = {
      ...base,
      shop: { ...base.shop, pay_cod: false, pay_upi: true },
    } as OnboardingInput
    expect(done(off).pay).toBe(false)
    const ok = {
      ...off,
      settings: { shop_name: 'Demo', upi_id: 'demo@okaxis', payee_name: 'Demo' },
    } as OnboardingInput
    expect(done(ok).pay).toBe(true)
  })

  it('is complete when the required steps are done, even if the optional ones are not', () => {
    const ready = {
      ...base,
      shop: { ...base.shop, whatsapp: '919876543210', is_published: true },
      products: [product],
      recoveryEmailVerified: true,
    } as unknown as OnboardingInput
    const p = progress(onboardingSteps(ready))
    expect(p).toMatchObject({ done: 5, total: 5, complete: true, next: null })
    expect(done(ready)).toMatchObject({ look: false, order: false })
  })

  it('points at the first undone required step', () => {
    expect(progress(onboardingSteps(base)).next?.id).toBe('product')
  })

  it('counts a saved look and a first order as done', () => {
    const d = done({
      ...base,
      ordersUsed: 2,
      shop: { ...base.shop, theme: {} },
    } as unknown as OnboardingInput)
    expect(d).toMatchObject({ look: true, order: true })
  })
})
