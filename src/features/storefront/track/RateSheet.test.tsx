import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import type { OrderSummary } from '../types'
import { RateSheet } from './RateSheet'

afterEach(cleanup)

const order = (over: Partial<OrderSummary> = {}): OrderSummary =>
  ({ id: '11111111-1111-4111-8111-111111111111', order_no: 7, status: 'delivered', item_count: 1, items: [], rating: null, review: null, can_write_review: false, ...over }) as unknown as OrderSummary

function show(o: OrderSummary) {
  const rpc = vi.fn(async () => ({ data: null, error: null }))
  const client = { rpc } as unknown as SupabaseClient
  const auth: AuthContextValue = { status: 'signedIn', session: { user: { id: 'u' } } as Session, client, signIn: async () => {}, signOut: async () => {}, signUp: async () => {}, resetPassword: async () => {}, updatePassword: async () => {} }
  const onClose = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={auth}>
        <RateSheet order={o} slug="shop" onClose={onClose} />
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { rpc, onClose }
}

describe('RateSheet', () => {
  it('needs a star before it can be sent, then sends stars only (no review box on a shop without the feature)', async () => {
    const { rpc, onClose } = show(order())
    const send = screen.getByRole('button', { name: 'Submit' }) as HTMLButtonElement
    expect(send.disabled).toBe(true)
    expect(screen.queryByLabelText(/Write a review/)).toBeNull()
    fireEvent.click(screen.getByRole('radio', { name: '4 out of 5' }))
    expect(send.disabled).toBe(false)
    fireEvent.click(send)
    await waitFor(() => expect(onClose).toHaveBeenCalled())
    expect(rpc).toHaveBeenCalledWith('rate_order', { p_order_id: '11111111-1111-4111-8111-111111111111', p_rating: 4, p_review: null })
  })

  it('shows the review box when the shop takes written reviews and sends it trimmed', async () => {
    const { rpc } = show(order({ can_write_review: true, rating: 5 }))
    fireEvent.change(screen.getByLabelText(/Write a review/), { target: { value: '  Tasty  ' } })
    fireEvent.click(screen.getByRole('button', { name: 'Submit' }))
    await waitFor(() => expect(rpc).toHaveBeenCalledWith('rate_order', expect.objectContaining({ p_rating: 5, p_review: 'Tasty' })))
  })
})
