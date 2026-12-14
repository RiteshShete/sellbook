// @vitest-environment jsdom
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { AuthContext, type AuthContextValue } from '../../auth/authContext'
import { ProductGallery } from './ProductGallery'

afterEach(cleanup)

const client = {
  storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://files.test/${p}` } }) }) },
} as unknown as SupabaseClient
const auth: AuthContextValue = {
  status: 'signedOut',
  session: null as Session | null,
  client,
  signIn: async () => {},
  signOut: async () => {},
  signUp: async () => {},
  resetPassword: async () => {},
  updatePassword: async () => {},
}
const paths = ['o/a.webp', 'o/b.webp', 'o/c.webp']
const gallery = () =>
  render(
    <AuthContext.Provider value={auth}>
      <ProductGallery paths={paths} name="Kurta" />
    </AuthContext.Provider>,
  )

describe('ProductGallery swipe', () => {
  it('puts every picture in one strip the customer can drag, in order', () => {
    gallery()
    const slides = screen.getAllByRole('img').filter((i) => i.getAttribute('alt')?.startsWith('Picture'))
    expect(slides).toHaveLength(3)
    expect(slides[0]?.getAttribute('src')).toBe('https://files.test/o/a.webp')
    expect(slides[1]?.getAttribute('loading')).toBe('lazy')
  })

  it('highlights the thumbnail of the picture that was swiped to', () => {
    const { container } = gallery()
    const strip = container.querySelector('[tabindex="0"]') as HTMLElement
    Object.defineProperty(strip, 'clientWidth', { value: 300 })
    Object.defineProperty(strip, 'scrollLeft', { value: 600, configurable: true })
    fireEvent.scroll(strip)
    const pressed = screen.getAllByRole('button').map((b) => b.getAttribute('aria-pressed'))
    expect(pressed).toEqual(['false', 'false', 'true'])
  })

  it('scrolls the strip to a picture when its thumbnail is tapped', () => {
    const { container } = gallery()
    const strip = container.querySelector('[tabindex="0"]') as HTMLElement
    Object.defineProperty(strip, 'clientWidth', { value: 300 })
    const scrollTo = vi.fn()
    strip.scrollTo = scrollTo
    fireEvent.click(screen.getAllByRole('button')[1] as HTMLElement)
    expect(scrollTo).toHaveBeenCalledWith(expect.objectContaining({ left: 300 }))
  })
})
