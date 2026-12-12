import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { UpiPayCard } from './UpiPayCard'

afterEach(cleanup)

function show(over: Partial<Parameters<typeof UpiPayCard>[0]> = {}) {
  const onUtr = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <UpiPayCard
        amount={34000}
        advance={false}
        shopName="Ritesh Foods"
        details={{ upi_id: 'shop@upi', payee_name: 'Ritesh Foods' }}
        utr=""
        onUtr={onUtr}
        utrError={false}
        {...over}
      />
    </QueryClientProvider>,
  )
  return { onUtr }
}

describe('UpiPayCard (before Place Order)', () => {
  it('shows the amount and a UPI link for exactly that amount, with a note that has no order number yet', () => {
    show()
    expect(screen.getByText('₹340')).toBeTruthy()
    const href = screen.getByRole('link', { name: /Pay with a UPI app/ }).getAttribute('href') ?? ''
    expect(href).toContain('am=340.00')
    expect(href).toContain('tn=Order%20Ritesh%20Foods')
    expect(href).not.toMatch(/[?&](tr|mc)=/)
  })

  it('always offers the manual way: copy the UPI ID and the amount', () => {
    show()
    expect(screen.getByRole('button', { name: /Copy UPI ID: shop@upi/ })).toBeTruthy()
    expect(screen.getByRole('button', { name: /Copy the amount/ })).toBeTruthy()
  })

  it('says it is the advance for Pay on Delivery', () => {
    show({ advance: true, amount: 2600 })
    expect(screen.getByRole('heading', { name: /advance/i })).toBeTruthy()
    expect(screen.getByText('₹26')).toBeTruthy()
  })

  it('keeps only digits in the UTR (12 at most) and shows the error when told to', () => {
    const { onUtr } = show({ utrError: true })
    fireEvent.change(screen.getByLabelText(/UTR/), { target: { value: '12ab34 5678 9012 999' } })
    expect(onUtr).toHaveBeenCalledWith('123456789012')
    expect(screen.getByText(/A UTR has 12 digits/)).toBeTruthy()
  })
})
