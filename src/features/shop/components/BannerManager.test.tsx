import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { BannerManager } from './BannerManager'

const mocks = vi.hoisted(() => ({
  banners: [] as { id: string; image_path: string; product_id: string | null }[],
  add: vi.fn(),
  relink: vi.fn(),
  remove: vi.fn(),
}))

vi.mock('../hooks/useBanners', () => ({
  useBanners: () => ({ data: mocks.banners, isError: false }),
  useBannerActions: () => ({
    add: { mutate: mocks.add, isPending: false },
    relink: { mutate: mocks.relink, isPending: false },
    remove: { mutate: mocks.remove, isPending: false },
  }),
}))
vi.mock('../../catalog/hooks/useCatalog', () => ({
  useProducts: () => ({
    data: [
      { id: 'p1', name: 'Laddoo', is_active: true },
      { id: 'p2', name: 'Old item', is_active: false },
    ],
  }),
}))
vi.mock('../../auth/useAuth', () => ({
  useAuth: () => ({ client: { storage: { from: () => ({ getPublicUrl: (p: string) => ({ data: { publicUrl: `https://img.test/${p}` } }) }) } } }),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  mocks.banners = []
})

const banner = (n: number, product: string | null = null) => ({ id: `b${n}`, image_path: `o/banners/${n}.webp`, product_id: product })

describe('BannerManager', () => {
  it('counts the banners and offers only products that are on sale', () => {
    mocks.banners = [banner(1, 'p1')]
    render(<BannerManager />)
    expect(screen.getByText(/1 of 5 used/)).toBeTruthy()
    expect(screen.getAllByRole('option', { name: 'Laddoo' }).length).toBeGreaterThan(0)
    expect(screen.queryByRole('option', { name: 'Old item' })).toBeNull()
  })

  it('changing the link calls the relink action; "No link" sends null', () => {
    mocks.banners = [banner(1, null)]
    render(<BannerManager />)
    fireEvent.change(screen.getByLabelText('Opens this product'), { target: { value: 'p1' } })
    expect(mocks.relink).toHaveBeenCalledWith({ id: 'b1', productId: 'p1' })
    fireEvent.change(screen.getByLabelText('Opens this product'), { target: { value: '' } })
    expect(mocks.relink).toHaveBeenLastCalledWith({ id: 'b1', productId: null })
  })

  it('removing asks first, then removes', () => {
    mocks.banners = [banner(1)]
    render(<BannerManager />)
    fireEvent.click(screen.getByRole('button', { name: 'Remove banner' }))
    expect(mocks.remove).not.toHaveBeenCalled()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(mocks.remove).toHaveBeenCalledWith('b1', expect.anything())
  })

  it('at five banners the add button is off', () => {
    mocks.banners = [1, 2, 3, 4, 5].map((n) => banner(n))
    render(<BannerManager />)
    const add = screen.getByRole('button', { name: /Remove one to add another/ }) as HTMLButtonElement
    expect(add.disabled).toBe(true)
  })

  it('a picked file is added with the chosen product', () => {
    render(<BannerManager />)
    fireEvent.change(screen.getByLabelText('New banner opens'), { target: { value: 'p1' } })
    const file = new File(['x'], 'a.png', { type: 'image/png' })
    const input = document.querySelector('input[type="file"]') as HTMLInputElement
    fireEvent.change(input, { target: { files: [file] } })
    expect(mocks.add).toHaveBeenCalledWith({ file, productId: 'p1' })
  })
})
