// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { addLine, saveCart } from '../cart/cartStore'
import type { StoreProduct, StoreVariant } from '../types'
import { BuyBar } from './BuyBar'

afterEach(cleanup)
beforeEach(() => window.localStorage.clear())

const VID = '11111111-1111-4111-8111-111111111111'
const variant: StoreVariant = {
  id: VID,
  name: 'M',
  size_amount: null,
  size_unit: null,
  price: 25000,
  offer_price: null,
  offer_label: null,
  offer_ends_at: null,
  effective_price: 25000,
  stock_left: null,
}
const product = { id: 'p1', name: 'Tee', is_available: true, variants: [variant] } as unknown as StoreProduct

function bar(slug: string) {
  return render(
    <MemoryRouter>
      <BuyBar slug={slug} product={product} variant={variant} />
    </MemoryRouter>,
  )
}

describe('BuyBar', () => {
  it('shows only Add to cart (no price, no View cart) while the cart is empty', () => {
    bar('empty-shop')
    expect(screen.getByRole('button', { name: 'Add to cart' })).toBeTruthy()
    expect(screen.queryByText(/₹/)).toBeNull()
    expect(screen.queryByRole('link', { name: /View cart/ })).toBeNull()
  })

  it('shows the stepper and a View cart link with the item count once something is in the cart', () => {
    saveCart(window.localStorage, 'full-shop', addLine({ lines: [] }, VID, 25000, 2))
    bar('full-shop')
    expect(screen.getByRole('group', { name: 'Tee' })).toBeTruthy()
    const link = screen.getByRole('link', { name: /View cart \(2\)/ })
    expect(link.getAttribute('href')).toBe('/full-shop/cart')
  })
})
