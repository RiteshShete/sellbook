import { describe, expect, it } from 'vitest'
import { PublishChecklistItems } from '../storefront/contractOwner'
import {
  MISSING_TEXT,
  OfferVariantSchema,
  OnlineDetailsSchema,
  ShopSchema,
  hasFoodDetails,
  parseAllergens,
  parseDetailRows,
  parseLeadDays,
  parseNutrition,
  shopRules,
} from './schemas'

const shopRow = {
  slug: 'a-foods', tagline: null, banner_text: null, city: 'Pune', fssai_no: null, delivery_note: null,
  closed_message: null, whatsapp: '919876543210', logo_path: null, is_published: false, ever_published: false,
  accepts_orders: true, delivery_mode: 'both', delivery_fee: '40.00', min_order: 200, free_delivery_above: '500.00',
  lead_time_hours: 24, pay_upi: true, pay_cod: true,
}

describe('ShopSchema', () => {
  it('treats a shop with no "sells" value as selling both, and refuses an unknown one', () => {
    expect(ShopSchema.parse(shopRow).sells).toBe('both')
    expect(ShopSchema.parse({ ...shopRow, sells: 'food' }).sells).toBe('food')
    expect(ShopSchema.safeParse({ ...shopRow, sells: 'cars' }).success).toBe(false)
  })
  it('turns the database rupees into integer paise', () => {
    const shop = ShopSchema.parse(shopRow)
    expect([shop.delivery_fee, shop.min_order, shop.free_delivery_above]).toEqual([4000, 20000, 50000])
    expect(shopRules(shop)).toEqual({ deliveryFee: 4000, freeDeliveryAbove: 50000, minOrder: 20000 })
  })

  it('keeps "no free delivery threshold" as null', () => {
    expect(shopRules(ShopSchema.parse({ ...shopRow, free_delivery_above: null })).freeDeliveryAbove).toBeNull()
  })

  it('refuses an unknown delivery mode', () => {
    expect(ShopSchema.safeParse({ ...shopRow, delivery_mode: 'drone' }).success).toBe(false)
  })
})

describe('OfferVariantSchema', () => {
  it('reads a variant with its product and an offer in paise', () => {
    const v = OfferVariantSchema.parse({
      id: 'v1', name: 'Retail', size_amount: '500', size_unit: 'g', price: '150.00', offer_price: '120.00', offer_label: 'Diwali',
      offer_starts_at: '2026-11-23T18:30:00+00:00', offer_ends_at: '2026-11-25T18:30:00+00:00',
      products: { id: 'p1', name: 'Chakli', is_active: true, sort_order: 0 },
    })
    expect([v.price, v.offer_price]).toEqual([15000, 12000])
  })
})

describe('publish checklist wording', () => {
  it('has a sentence for every item the server can report', () => {
    for (const item of PublishChecklistItems) expect(MISSING_TEXT[item]).toBeTruthy()
  })
})

describe('parseAllergens', () => {
  it('splits on commas, trims and drops empties', () => {
    expect(parseAllergens(' nuts, milk , ,gluten ')).toEqual(['nuts', 'milk', 'gluten'])
    expect(parseAllergens('')).toEqual([])
  })
  it('keeps at most 20, as the database allows', () => {
    expect(parseAllergens(Array.from({ length: 30 }, (_, i) => `a${i}`).join(',')).length).toBe(20)
  })
})

describe('parseNutrition', () => {
  it('turns filled boxes into numbers and skips blank ones', () => {
    expect(parseNutrition({ energy_kcal: '250', protein_g: ' 6,5 ', fat_g: '' })).toEqual({ ok: true, value: { energy_kcal: 250, protein_g: 6.5 } })
  })
  it('is null when nothing is filled in', () => {
    expect(parseNutrition({})).toEqual({ ok: true, value: null })
  })
  it('names the first bad field', () => {
    expect(parseNutrition({ sugars_g: 'lots' })).toEqual({ ok: false, error: 'Sugars (g): enter a number from 0 to 100000' })
    expect(parseNutrition({ fat_g: '-1' }).ok).toBe(false)
  })
})

describe('hasFoodDetails', () => {
  const base = { description: 'x', ingredients: null, allergens: [], veg_type: null, shelf_life: null, is_available: true, image_paths: [], nutrition: null }
  it('is false for a product with only the normal details', () => {
    expect(hasFoodDetails(base)).toBe(false)
  })
  it('is true when any food-only detail is saved', () => {
    expect(hasFoodDetails({ ...base, veg_type: 'veg' })).toBe(true)
    expect(hasFoodDetails({ ...base, allergens: ['nuts'] })).toBe(true)
    expect(hasFoodDetails({ ...base, nutrition: { protein_g: 3 } })).toBe(true)
  })
})

describe('product details rows', () => {
  it('drops empty rows and trims the rest', () => {
    expect(parseDetailRows([{ label: ' Fabric ', value: ' Cotton ' }, { label: '', value: '' }])).toEqual({
      ok: true,
      value: [{ label: 'Fabric', value: 'Cotton' }],
    })
  })
  it('refuses a half-filled row, long text and more than 8 rows', () => {
    expect(parseDetailRows([{ label: 'Fabric', value: '' }]).ok).toBe(false)
    expect(parseDetailRows([{ label: 'x'.repeat(31), value: 'a' }]).ok).toBe(false)
    expect(parseDetailRows([{ label: 'a', value: 'x'.repeat(201) }]).ok).toBe(false)
    expect(parseDetailRows(Array.from({ length: 9 }, (_, i) => ({ label: `L${i}`, value: 'v' }))).ok).toBe(false)
  })
  it('reads made-to-order days: empty = ready stock, 1 to 90 only', () => {
    expect(parseLeadDays('')).toEqual({ ok: true, value: null })
    expect(parseLeadDays(' 7 ')).toEqual({ ok: true, value: 7 })
    for (const bad of ['0', '91', '2.5', 'abc', '-3']) expect(parseLeadDays(bad).ok, bad).toBe(false)
  })
  it('reads a product row from before the migration (no details, no days)', () => {
    const d = OnlineDetailsSchema.parse({ description: null, ingredients: null, allergens: [], veg_type: null, shelf_life: null, is_available: true, image_paths: [], nutrition: null })
    expect(d.details).toEqual([])
    expect(d.lead_time_days).toBeNull()
  })
})
