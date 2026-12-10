import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { AddressSuggestion } from '../../../lib/reverseGeocode'
import { UseLocationButton } from './UseLocationButton'

const lookup = vi.fn<(lat: number, lon: number) => Promise<AddressSuggestion | null>>()
vi.mock('../../../lib/reverseGeocode', () => ({
  reverseGeocode: (lat: number, lon: number) => lookup(lat, lon),
}))

const found = { area: 'Kasba Peth', city: 'Pune', pincode: '411001' }
const allow = () =>
  vi.stubGlobal('navigator', {
    geolocation: {
      getCurrentPosition: (ok: (p: unknown) => void) =>
        ok({ coords: { latitude: 18.5, longitude: 73.8 } }),
    },
  })

afterEach(() => {
  cleanup() // vitest globals are off, so testing-library does not clean up by itself
  vi.unstubAllGlobals()
})
beforeEach(() => lookup.mockReset())

describe('UseLocationButton', () => {
  it('suggests area, city and pincode from the pin and asks the customer to check them', async () => {
    allow()
    lookup.mockResolvedValue(found)
    const onFill = vi.fn()
    render(<UseLocationButton onFill={onFill} />)
    fireEvent.click(screen.getByRole('button', { name: /use my current location/i }))
    await waitFor(() => expect(onFill).toHaveBeenCalledWith(found))
    expect((await screen.findByRole('status')).textContent).toMatch(
      /check the area, city and pincode/i,
    )
  })

  it('leaves the form alone and says so when the lookup finds nothing', async () => {
    allow()
    lookup.mockResolvedValue(null)
    const onFill = vi.fn()
    render(<UseLocationButton onFill={onFill} />)
    fireEvent.click(screen.getByRole('button'))
    expect((await screen.findByRole('status')).textContent).toMatch(/type your address/i)
    expect(onFill).not.toHaveBeenCalled()
  })

  it('leaves the form alone when the browser refuses the position', async () => {
    vi.stubGlobal('navigator', {
      geolocation: {
        getCurrentPosition: (_ok: unknown, no: (e: unknown) => void) => no(new Error('denied')),
      },
    })
    const onFill = vi.fn()
    render(<UseLocationButton onFill={onFill} />)
    fireEvent.click(screen.getByRole('button'))
    expect((await screen.findByRole('status')).textContent).toMatch(/type your address/i)
    expect(lookup).not.toHaveBeenCalled()
    expect(onFill).not.toHaveBeenCalled()
  })

  it('sends one lookup however fast it is tapped', async () => {
    allow()
    lookup.mockResolvedValue(found)
    render(<UseLocationButton onFill={vi.fn()} />)
    const button = screen.getByRole('button')
    fireEvent.click(button)
    fireEvent.click(button)
    fireEvent.click(button)
    await screen.findByRole('status')
    expect(lookup).toHaveBeenCalledTimes(1)
  })

  it('is not shown on a browser without location support', () => {
    vi.stubGlobal('navigator', {})
    render(<UseLocationButton onFill={vi.fn()} />)
    expect(screen.queryByRole('button')).toBeNull()
  })
})
