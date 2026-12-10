import { z } from 'zod'

/**
 * Pin -> address suggestion, from OpenStreetMap's public Nominatim server (free, no key, no promise of uptime).
 * Only SUGGESTS: the customer edits every field and the server never prices from coordinates.
 * The server sees the position and the phone's IP address (Terms, "Who else handles it").
 */
const ENDPOINT = 'https://nominatim.openstreetmap.org/reverse'

export interface AddressSuggestion {
  area: string
  city: string
  /** Empty when OpenStreetMap has no (or a malformed) pincode for the spot. */
  pincode: string
}

const Reply = z.object({
  address: z
    .object({
      suburb: z.string().optional(),
      neighbourhood: z.string().optional(),
      village: z.string().optional(),
      hamlet: z.string().optional(),
      city: z.string().optional(),
      town: z.string().optional(),
      county: z.string().optional(),
      state_district: z.string().optional(),
      postcode: z.string().optional(),
    })
    .optional(),
})

/** The first thing OpenStreetMap knows about the spot, in the order a customer would write it. */
export function parseSuggestion(json: unknown): AddressSuggestion | null {
  const parsed = Reply.safeParse(json)
  const a = parsed.success ? parsed.data.address : undefined
  if (!a) return null
  const area = a.suburb ?? a.neighbourhood ?? a.village ?? a.hamlet ?? ''
  const city = a.city ?? a.town ?? a.county ?? a.state_district ?? ''
  const pin = (a.postcode ?? '').replace(/\s/g, '')
  const pincode = /^[1-9][0-9]{5}$/.test(pin) ? pin : ''
  return area || city || pincode ? { area, city, pincode } : null
}

/** One lookup. Resolves null on any failure or timeout: the form simply stays as it is. */
export async function reverseGeocode(lat: number, lon: number): Promise<AddressSuggestion | null> {
  const url = `${ENDPOINT}?format=jsonv2&addressdetails=1&zoom=18&accept-language=en&lat=${lat}&lon=${lon}`
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) })
    return res.ok ? parseSuggestion(await res.json()) : null
  } catch {
    return null // slow, blocked or offline: never stops an order
  }
}
