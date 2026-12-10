import { afterEach, describe, expect, it, vi } from 'vitest'
import { parseSuggestion, reverseGeocode } from './reverseGeocode'

describe('parseSuggestion', () => {
  it('takes area, city and pincode in the order a customer would write them', () => {
    const json = {
      address: { suburb: 'Kasba Peth', city: 'Pune', postcode: '411 001', state: 'Maharashtra' },
    }
    expect(parseSuggestion(json)).toEqual({ area: 'Kasba Peth', city: 'Pune', pincode: '411001' })
  })
  it('falls back to village and county when there is no suburb or city', () => {
    expect(parseSuggestion({ address: { village: 'Ralegan Siddhi', county: 'Parner' } })).toEqual({
      area: 'Ralegan Siddhi',
      city: 'Parner',
      pincode: '',
    })
  })
  it('drops a pincode that is not six digits', () => {
    expect(parseSuggestion({ address: { city: 'Pune', postcode: '4110' } })?.pincode).toBe('')
    expect(parseSuggestion({ address: { city: 'Pune', postcode: '011001' } })?.pincode).toBe('')
  })
  it('is null when there is nothing usable or the shape is wrong', () => {
    expect(parseSuggestion({ address: {} })).toBeNull()
    expect(parseSuggestion({ error: 'Unable to geocode' })).toBeNull()
    expect(parseSuggestion('nope')).toBeNull()
  })
})

describe('reverseGeocode', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('asks OpenStreetMap once for the position and returns the suggestion', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValue({
        ok: true,
        json: async () => ({ address: { city: 'Pune', postcode: '411001' } }),
      })
    vi.stubGlobal('fetch', fetchMock)
    expect(await reverseGeocode(18.5195, 73.8553)).toEqual({
      area: '',
      city: 'Pune',
      pincode: '411001',
    })
    expect(fetchMock).toHaveBeenCalledTimes(1)
    expect(String(fetchMock.mock.calls[0]?.[0])).toContain('lat=18.5195&lon=73.8553')
  })
  it('is null (not an error) when the server fails, is blocked or the network is down', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: false, status: 429 }))
    expect(await reverseGeocode(1, 2)).toBeNull()
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')))
    expect(await reverseGeocode(1, 2)).toBeNull()
  })
})
