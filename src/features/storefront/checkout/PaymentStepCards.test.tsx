import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { ConfirmPayment } from './ConfirmPayment'
import { PaymentMethods } from './PaymentMethods'
import { PaymentStep } from './PaymentStep'
import { UpiMethodPanel } from './UpiMethodPanel'

afterEach(cleanup)

const wrap = (ui: React.ReactNode) => render(<QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>{ui}</QueryClientProvider>)

describe('PaymentMethods: the chosen card grows, the others stay small', () => {
  const panel = <p>the UPI panel</p>
  it('puts the details inside the chosen method only', () => {
    const { rerender } = render(<PaymentMethods methods={['upi', 'cod']} value="upi" onChange={() => {}} detail={panel} />)
    expect(screen.getByText('the UPI panel')).toBeTruthy()
    rerender(<PaymentMethods methods={['upi', 'cod']} value="cod" onChange={() => {}} detail={undefined} />)
    expect(screen.queryByText('the UPI panel')).toBeNull()
  })

  it('shows the details in the card of the selected method, not under the list', () => {
    render(<PaymentMethods methods={['upi', 'cod']} value="upi" onChange={() => {}} detail={panel} />)
    const card = screen.getByText('the UPI panel').closest('div.rounded-2xl')
    expect(card?.textContent).toContain('Pay with UPI')
    expect(card?.textContent).not.toContain('Pay on Delivery')
  })

  it('switches method when another row is chosen', () => {
    const onChange = vi.fn()
    render(<PaymentMethods methods={['upi', 'cod']} value="upi" onChange={onChange} />)
    fireEvent.click(screen.getByRole('radio', { name: /Pay on Delivery/ }))
    expect(onChange).toHaveBeenCalledWith('cod')
  })
})

describe('UpiMethodPanel', () => {
  it('shows what to pay, the UPI ID, a copy button and an Open UPI app link for exactly that amount (no order number yet, no tr or mc)', () => {
    wrap(<UpiMethodPanel amount={406800} shopName="Ritesh Foods" vpa="shop@upi" payee="Ritesh Foods" />)
    expect(screen.getByText('Pay exactly')).toBeTruthy()
    expect(screen.getByText('₹4,068')).toBeTruthy()
    expect(screen.getByText('shop@upi')).toBeTruthy()
    expect(screen.getByRole('button', { name: /Copy UPI ID/ })).toBeTruthy()
    const href = screen.getByRole('link', { name: 'Open UPI app' }).getAttribute('href') ?? ''
    expect(href).toContain('am=4068.00')
    expect(href).toContain('tn=Order%20Ritesh%20Foods')
    expect(href).not.toMatch(/[?&](tr|mc)=/)
  })
})

describe('ConfirmPayment', () => {
  function show(over: Partial<Parameters<typeof ConfirmPayment>[0]> = {}) {
    const onUtr = vi.fn()
    const onPaid = vi.fn()
    wrap(<ConfirmPayment amount={406800} utr="" onUtr={onUtr} utrError={false} paid={false} onPaid={onPaid} {...over} />)
    return { onUtr, onPaid }
  }

  it('asks for the UTR and offers "I have paid" with the amount', () => {
    show()
    expect(screen.getByRole('heading', { name: 'Confirm Payment' })).toBeTruthy()
    expect(screen.getByLabelText('UTR Number')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'I have paid ₹4,068' })).toBeTruthy()
  })

  it('keeps only the digits of the UTR (12 at most) and shows the error when told to', () => {
    const { onUtr } = show({ utrError: true })
    fireEvent.change(screen.getByLabelText('UTR Number'), { target: { value: '12ab34 5678 9012 999' } })
    expect(onUtr).toHaveBeenCalledWith('123456789012')
    expect(screen.getByText(/A UTR has 12 digits/)).toBeTruthy()
  })

  it('Paste reads the clipboard and cleans it', async () => {
    const readText = vi.fn().mockResolvedValue(' 1234 5678 9012 ')
    Object.assign(navigator, { clipboard: { readText } })
    const { onUtr } = show()
    fireEvent.click(screen.getByRole('button', { name: 'Paste' }))
    await vi.waitFor(() => expect(onUtr).toHaveBeenCalledWith('123456789012'))
  })

  it('ticking "I have paid" reports it', () => {
    const { onPaid } = show()
    fireEvent.click(screen.getByRole('checkbox', { name: /I have paid/ }))
    expect(onPaid).toHaveBeenCalledWith(true)
  })
})

describe('PaymentStep: what each choice shows', () => {
  const base = {
    summary: { name: 'Asha', mode: 'pickup' as const, address: 'Shop', phone: '9876543210' },
    totals: { subtotal: 406800, offerSavings: 0, deliveryFee: 0, total: 406800, belowMinimum: false },
    methods: ['upi', 'cod'] as ('upi' | 'cod')[],
    blocked: null,
    failure: null,
    advancePercent: 0,
    upi: null,
    utr: '',
    onUtr: () => {},
    utrError: false,
    paid: false,
    onPaid: () => {},
    onMethod: () => {},
    placing: false,
    onPlace: () => {},
  }
  const upi = { amount: 406800, shopName: 'Ritesh Foods', details: { upi_id: 'shop@upi', payee_name: 'Ritesh Foods' } }

  it('UPI chosen: the card grows (QR panel inside it) and Confirm Payment shows', () => {
    wrap(<PaymentStep {...base} method="upi" upi={upi} />)
    expect(screen.getByText('Pay exactly')).toBeTruthy()
    expect(screen.getByRole('heading', { name: 'Confirm Payment' })).toBeTruthy()
  })

  it('Pay on Delivery with no advance: both rows stay small, no QR and no Confirm Payment', () => {
    wrap(<PaymentStep {...base} method="cod" />)
    expect(screen.queryByText('Pay exactly')).toBeNull()
    expect(screen.queryByRole('heading', { name: 'Confirm Payment' })).toBeNull()
  })

  it('Pay on Delivery with an advance: the note and the advance amount are inside its card', () => {
    wrap(<PaymentStep {...base} method="cod" advancePercent={50} upi={{ ...upi, amount: 203400 }} />)
    expect(screen.getByText(/Need to pay 50% amount as advance/)).toBeTruthy()
    expect(screen.getByText('₹2,034')).toBeTruthy()
    expect(screen.getByRole('checkbox', { name: 'I have paid ₹2,034' })).toBeTruthy()
  })

  it('blocks Place Order while the UTR is half typed', () => {
    wrap(<PaymentStep {...base} method="upi" upi={upi} utr="1234" utrError />)
    expect((screen.getByRole('button', { name: 'Place Order' }) as HTMLButtonElement).disabled).toBe(true)
  })
})
