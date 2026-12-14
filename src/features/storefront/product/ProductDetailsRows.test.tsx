// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import { catalog } from '../store.fixtures'
import type { StoreProduct, StoreShop } from '../types'
import { ProductDetails } from './ProductDetails'

afterEach(cleanup)

const base = catalog().products[0] as StoreProduct
const shop = { min_order: 0, free_delivery_above: null, delivery_note: null } as unknown as StoreShop

describe('ProductDetails: label + value rows', () => {
  it('lists the owner rows under "Details"', () => {
    render(<ProductDetails product={{ ...base, description: null, ingredients: null, nutrition: null, allergens: [], shelf_life: null, details: [{ label: 'Fabric', value: 'Cotton' }, { label: 'Fit', value: 'Regular' }] }} shop={shop} />)
    expect(screen.getByText('Details')).toBeTruthy()
    expect(screen.getByText('Fabric').tagName).toBe('DT')
    expect(screen.getByText('Cotton').tagName).toBe('DD')
  })
  it('shows no Details row for a product without any', () => {
    render(<ProductDetails product={{ ...base, details: [], description: 'Nice' }} shop={shop} />)
    expect(screen.queryByText('Details')).toBeNull()
  })
})
