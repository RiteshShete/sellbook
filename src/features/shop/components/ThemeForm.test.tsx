import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { THEME_PRESETS } from '../../../lib/shopThemePresets'
import type { Shop } from '../schemas'
import { ThemeForm } from './ThemeForm'

const save = vi.fn()
const reset = vi.fn()
let call = 0
// The form calls useUpdateShop twice (save, reset), in that order, on every render.
vi.mock('../hooks/useShop', () => ({
  useUpdateShop: () => ({ mutate: call++ % 2 === 0 ? save : reset, isPending: false }),
}))
vi.mock('../../settings/hooks/useSettings', () => ({
  useSettings: () => ({ data: { shop_name: 'Sellora' } }),
}))
// The preview draws the real shop card; it has its own look in the browser tests.
vi.mock('./ThemePreview', () => ({ ThemePreview: () => <div>preview</div> }))

afterEach(() => {
  cleanup()
  save.mockClear()
  reset.mockClear()
  call = 0
})

const shop = (theme: Shop['theme'] = null): Shop => ({ slug: 'sellora', theme }) as unknown as Shop

const byName = (id: string) => {
  const found = THEME_PRESETS.find((p) => p.id === id)
  if (!found) throw new Error(`no starter ${id}`)
  return found
}

describe('ThemeForm', () => {
  it('starts from the standard look, says so, and offers no reset', () => {
    render(<ThemeForm shop={shop()} />)
    expect(screen.getByText(/use the standard look/)).toBeTruthy()
    expect(screen.queryByRole('button', { name: /standard look/ })).toBeNull()
    expect(screen.getByRole('button', { name: 'Cream' }).getAttribute('aria-pressed')).toBe('true')
  })

  it('saves the look of a chosen starter', () => {
    render(<ThemeForm shop={shop()} />)
    fireEvent.click(screen.getByRole('button', { name: 'Midnight' }))
    fireEvent.click(screen.getByRole('button', { name: 'Save look' }))
    expect(save).toHaveBeenCalledWith({ theme: byName('midnight').theme })
  })

  it('refuses to save colours that are too faint, and says which', () => {
    render(<ThemeForm shop={shop()} />)
    fireEvent.change(screen.getByLabelText('Text'), { target: { value: '#fffaf0' } })
    expect((screen.getByRole('button', { name: 'Save look' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    expect(screen.getByRole('alert').textContent).toContain('Text on the page background')
  })

  it('ignores a half-typed colour and shows a hint', () => {
    render(<ThemeForm shop={shop()} />)
    const box = screen.getByLabelText('Buttons') as HTMLInputElement
    fireEvent.change(box, { target: { value: '#12' } })
    expect(screen.getByText('Use a colour like #1a2b3c')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Save look' }))
    expect(save).toHaveBeenCalledWith({ theme: byName('cream').theme })
  })

  it('with a saved look: nothing to save until something changes, and it can go back to the standard look', () => {
    render(<ThemeForm shop={shop(byName('gold').theme)} />)
    expect(screen.getByText(/use your own look/)).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Save look' }) as HTMLButtonElement).disabled).toBe(
      true,
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Light' }))
    expect((screen.getByRole('button', { name: 'Save look' }) as HTMLButtonElement).disabled).toBe(
      false,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Go back to the standard look' }))
    expect(reset).toHaveBeenCalledWith({ theme: null })
  })
})
