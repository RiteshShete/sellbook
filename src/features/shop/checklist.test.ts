import { describe, expect, it } from 'vitest'
import type { Product } from '../catalog/schemas'
import { CHECKLIST_ROWS, missingForPublish, type ChecklistInput } from './checklist'
import { MISSING_TEXT } from './schemas'

const product = (over: Partial<Product> = {}): Product => ({
  id: '00000000-0000-4000-8000-000000000001',
  name: 'Besan Ladoo',
  sort_order: 0,
  is_active: true,
  is_available: true,
  category_id: null,
  variants: [
    {
      id: '00000000-0000-4000-8000-000000000002',
      product_id: '00000000-0000-4000-8000-000000000001',
      name: '250 g',
      price: 16000,
      cost_price: null,
      size_amount: null,
      size_unit: null,
      sort_order: 0,
      is_active: true,
      deleted_at: null,
    },
  ],
  ...over,
})

const ready = (over: Partial<ChecklistInput> = {}): ChecklistInput => ({
  shop: { whatsapp: '919000000001', pay_upi: false, pay_cod: true },
  settings: { shop_name: 'Sellora', upi_id: null, payee_name: null },
  products: [product()],
  recoveryEmailVerified: true,
  planStatus: 'active',
  ...over,
})

describe('missingForPublish', () => {
  it('is empty when everything the server checks is in place', () => {
    expect(missingForPublish(ready())).toEqual([])
  })

  it('lists what is missing, in the order shown', () => {
    const none: ChecklistInput = {
      shop: { whatsapp: null, pay_upi: false, pay_cod: false },
      settings: { shop_name: '  ', upi_id: null, payee_name: null },
      products: [],
      recoveryEmailVerified: false,
      planStatus: 'locked',
    }
    expect(missingForPublish(none)).toEqual([
      'shop_name',
      'available_variant',
      'whatsapp',
      'recovery_email',
      'payment_method',
      'plan_active',
    ])
  })

  it('needs a product that is active, available and has an active variant with a price', () => {
    expect(missingForPublish(ready({ products: [product({ is_active: false })] }))).toEqual([
      'available_variant',
    ])
    expect(missingForPublish(ready({ products: [product({ is_available: false })] }))).toEqual([
      'available_variant',
    ])
    const free = product({ variants: product().variants.map((v) => ({ ...v, price: 0 })) })
    expect(missingForPublish(ready({ products: [free] }))).toEqual(['available_variant'])
  })

  it('accepts UPI only with a valid UPI ID and a payee name; cash on delivery alone is enough', () => {
    const upi = { pay_upi: true, pay_cod: false, whatsapp: '919000000001' }
    expect(missingForPublish(ready({ shop: upi }))).toEqual(['payment_method'])
    expect(
      missingForPublish(
        ready({
          shop: upi,
          settings: { shop_name: 'S', upi_id: 'shop@okbank', payee_name: 'Shop' },
        }),
      ),
    ).toEqual([])
    expect(
      missingForPublish(
        ready({
          shop: upi,
          settings: { shop_name: 'S', upi_id: 'not-a-upi-id', payee_name: 'Shop' },
        }),
      ),
    ).toEqual(['payment_method'])
  })

  it('treats trial and active plans as fine, an unknown plan too (the database decides)', () => {
    expect(missingForPublish(ready({ planStatus: 'trial' }))).toEqual([])
    expect(missingForPublish(ready({ planStatus: null }))).toEqual([])
    expect(missingForPublish(ready({ planStatus: 'grace_readonly' }))).toEqual(['plan_active'])
  })
})

describe('CHECKLIST_ROWS', () => {
  it('has one row per item the checklist can report, each with a plain-words hint', () => {
    for (const r of CHECKLIST_ROWS) expect(MISSING_TEXT[r.item]).toBeTruthy()
    expect(CHECKLIST_ROWS.map((r) => r.item)).toEqual([
      'shop_name',
      'available_variant',
      'whatsapp',
      'recovery_email',
      'payment_method',
      'plan_active',
    ])
  })
})
