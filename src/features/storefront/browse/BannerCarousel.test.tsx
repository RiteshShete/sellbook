import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import BannerCarousel from './BannerCarousel'

afterEach(cleanup)

const P1 = '11111111-1111-4111-8111-111111111111'
const row = (n: number, product: string | null, name: string | null) => ({
  id: `00000000-0000-4000-8000-00000000000${n}`, image_path: `o/banners/${n}.webp`, product_id: product, product_name: name,
})

function show(banners: unknown, error: { message: string } | null = null) {
  const rpc = vi.fn(async () => ({ data: banners, error }))
  const client = {
    rpc,
    storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://img.test/${p}` } }) }) },
  } as unknown as SupabaseClient
  const auth: AuthContextValue = { status: 'signedIn', session: { user: { id: 'u' } } as Session, client, signIn: async () => {}, signOut: async () => {}, signUp: async () => {}, resetPassword: async () => {}, updatePassword: async () => {} }
  const view = render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <AuthContext.Provider value={auth}>
        <MemoryRouter>
          <BannerCarousel slug="ritesh-foods" />
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  )
  return { ...view, rpc }
}

describe('BannerCarousel', () => {
  it('shows each banner, and a linked one opens its product', async () => {
    const { rpc } = show([row(1, P1, 'Laddoo'), row(2, null, null)])
    const linked = await screen.findByRole('link', { name: 'Offer: Laddoo' })
    expect(linked.getAttribute('href')).toBe(`/ritesh-foods/products/${P1}`)
    expect(screen.getByAltText('Banner 2 of 2')).toBeTruthy()
    expect(screen.getAllByRole('link')).toHaveLength(1) // the unlinked banner is a plain picture
    expect(rpc).toHaveBeenCalledWith('storefront_banners', { p_slug: 'ritesh-foods' })
  })

  it('has a pause button and one dot per banner when there is more than one', async () => {
    show([row(1, null, null), row(2, null, null)])
    const pause = await screen.findByRole('button', { name: 'Pause the banners' })
    fireEvent.click(pause)
    expect(screen.getByRole('button', { name: 'Start rolling the banners' })).toBeTruthy()
    expect(screen.getAllByRole('button', { name: /Show banner/ })).toHaveLength(2)
  })

  it('a single banner has no controls', async () => {
    show([row(1, null, null)])
    await screen.findByAltText('Banner 1 of 1')
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('draws nothing when the shop has none, or the read fails', async () => {
    const empty = show([])
    await vi.waitFor(() => expect(empty.rpc).toHaveBeenCalled())
    expect(empty.container.textContent).toBe('')
    cleanup()
    const failed = show(null, { message: 'down' })
    await vi.waitFor(() => expect(failed.rpc).toHaveBeenCalled())
    expect(failed.container.textContent).toBe('')
  })
})
