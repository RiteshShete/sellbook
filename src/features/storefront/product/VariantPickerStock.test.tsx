// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import type { StoreVariant } from '../types'
import { VariantPicker } from './VariantPicker'

afterEach(cleanup)

const variant = (id: string, name: string, stock_left: number | null): StoreVariant => ({
  id,
  name,
  size_amount: null,
  size_unit: null,
  price: 10000,
  offer_price: null,
  offer_label: null,
  offer_ends_at: null,
  effective_price: 10000,
  stock_left,
})

describe('VariantPicker stock', () => {
  const variants = [variant('a', 'M', 0), variant('b', 'L', 3), variant('c', 'XL', null)]

  it('cannot choose a sold-out option, and says so', () => {
    render(<VariantPicker variants={variants} value={null} onChange={() => {}} />)
    expect((screen.getByRole('radio', { name: /M/ }) as HTMLInputElement).disabled).toBe(true)
    expect(screen.getByText('Sold out')).toBeTruthy()
    expect((screen.getByRole('radio', { name: /^L/ }) as HTMLInputElement).disabled).toBe(false)
  })
  it('shows "Only N left" for the chosen option when it is nearly gone', () => {
    render(<VariantPicker variants={variants} value="b" onChange={() => {}} />)
    expect(screen.getByRole('status').textContent).toBe('Only 3 left')
  })
  it('shows nothing extra when stock is not counted or plentiful', () => {
    render(<VariantPicker variants={[variant('c', 'XL', null), variant('d', 'S', 40)]} value="d" onChange={() => {}} />)
    expect(screen.queryByRole('status')).toBeNull()
  })
})
