import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { OrderWithItems } from '../../orders/schemas'
import type { Settings } from '../../settings/schemas'
import type { BillState } from '../schemas'
import { BillReady } from './BillReady'

const share = vi.fn()
const blob = new Blob(['png'], { type: 'image/png' })
vi.mock('../hooks/useShareBill', () => ({ useShareBill: () => share }))
vi.mock('../hooks/useBills', () => ({
  useBillImage: () => ({ blob, url: 'blob:bill', error: null }),
}))
vi.mock('../../plan/hooks/usePlan', () => ({ useCanWrite: () => true }))

// Only the fields BillReady reads; the rest of the row does not matter here.
const order = {
  customer_name: 'Ravi',
  customer_phone: '919876543210',
  payment_status: 'pending',
  bill_prefix: 'INV',
} as unknown as OrderWithItems
const settings = {
  shop_name: 'Asha Cakes',
  bill_prefix: 'INV',
  upi_id: 'shop@okicici',
  payee_name: 'Asha Cakes',
  use_dynamic_qr: true,
  qr_path: null,
} as unknown as Settings
const stateWith = (currentHash: string): BillState => ({
  bills: [
    {
      id: '00000000-0000-4000-8000-000000000001',
      order_id: '00000000-0000-4000-8000-000000000000',
      bill_no: 7,
      revision: 1,
      image_path: 'u/2026/bill-1.png',
      total_at_generation: 50000,
      items_hash: 'h1',
      generated_at: '2026-10-10T05:00:00+00:00',
      image_purged_at: null,
    },
  ],
  currentHash,
})

const show = (state: BillState) =>
  render(
    <MemoryRouter>
      <BillReady
        order={order}
        settings={settings}
        state={state}
        regenerating={false}
        onRegenerate={() => undefined}
      />
    </MemoryRouter>,
  )

afterEach(cleanup) // vitest globals are off, so testing-library does not clean up by itself

describe('BillReady buttons', () => {
  const open = vi.fn()
  beforeEach(() => {
    share.mockClear()
    open.mockClear()
    vi.stubGlobal('open', open)
  })

  it('Send payment message opens the customer chat by number with the amount and UPI link', () => {
    show(stateWith('h1'))
    fireEvent.click(screen.getByRole('button', { name: /send payment message/i }))
    expect(share).not.toHaveBeenCalled()
    const url = decodeURIComponent(String(open.mock.calls[0]?.[0]))
    expect(url).toContain('wa.me/919876543210')
    expect(url).toContain('Amount: ₹500')
    expect(url).toContain('upi://pay?pa=shop%40okicici&pn=Asha%20Cakes&am=500.00')
  })

  it('Share bill shares the picture under the bill file name and opens no chat', () => {
    show(stateWith('h1'))
    fireEvent.click(screen.getByRole('button', { name: /share bill/i }))
    expect(open).not.toHaveBeenCalled()
    expect(share).toHaveBeenCalledWith({ blob, fileName: 'INV-0007.png', title: 'Bill INV-0007' })
  })

  it('an outdated bill asks first and sends nothing until confirmed', () => {
    show(stateWith('changed'))
    fireEvent.click(screen.getByRole('button', { name: /share bill/i }))
    expect(share).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: /share anyway/i }))
    expect(share).toHaveBeenCalledTimes(1)
  })
})
