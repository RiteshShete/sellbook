// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

const shop = vi.hoisted(() => ({ data: { name: 'Asha Foods', whatsapp: '9876543210', logo_path: null } as Record<string, unknown> | undefined }))
vi.mock('../hooks/useStore', () => ({ useStoreShop: () => shop }))
vi.mock('../../auth/useAuth', () => ({ useAuth: () => ({ client: null }) }))
vi.mock('../api/storefrontApi', () => ({ imageUrl: () => '' }))

import { StoreBar } from './StoreBar'

afterEach(cleanup)
const view = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <StoreBar slug="asha" />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('StoreBar WhatsApp', () => {
  it('links to the shop on WhatsApp when the shop has a number', () => {
    view()
    const a = screen.getByRole('link', { name: /WhatsApp/ })
    expect(a.getAttribute('href')).toMatch(/^https:\/\/wa\.me\/919876543210\?text=Hi%20Asha%20Foods$/)
  })

  it('shows nothing when the shop has no number', () => {
    shop.data = { name: 'Asha Foods', whatsapp: null, logo_path: null }
    view()
    expect(screen.queryByRole('link', { name: /WhatsApp/ })).toBeNull()
  })
})
