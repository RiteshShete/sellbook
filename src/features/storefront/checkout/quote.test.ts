import { describe, expect, it } from 'vitest'
import { pincodeFor, shopWithQuote } from './quote'
import type { StoreShop } from '../types'

const saved = [{ id: 'a1', pincode: '411038' }, { id: 'a2', pincode: '12345' }]
const shop = { delivery_fee: 4000, free_delivery_above: 50000 } as StoreShop

describe('pincodeFor', () => {
  it('uses the saved address chosen', () => expect(pincodeFor('a1', saved, 'ignored')).toBe('411038'))
  it('uses what is typed for a new address, once it is complete', () => {
    expect(pincodeFor(null, saved, ' 400001 ')).toBe('400001')
    expect(pincodeFor(null, saved, '4000')).toBeNull()
    expect(pincodeFor(null, saved, undefined)).toBeNull()
  })
  it('is null for a saved address with a bad pincode or an unknown id', () => {
    expect(pincodeFor('a2', saved, '')).toBeNull()
    expect(pincodeFor('zz', saved, '')).toBeNull()
  })
})

describe('shopWithQuote', () => {
  it('applies the area rule of a deliverable quote', () => {
    const s = shopWithQuote(shop, { deliverable: true, fee: 3000, free_above: 30000, area: 'Pune' })
    expect([s.delivery_fee, s.free_delivery_above]).toEqual([3000, 30000])
  })
  it('keeps the flat rule without a quote or when the area is not delivered', () => {
    expect(shopWithQuote(shop, undefined)).toBe(shop)
    expect(shopWithQuote(shop, { deliverable: false, fee: 0, free_above: null, area: null })).toBe(shop)
  })
})
