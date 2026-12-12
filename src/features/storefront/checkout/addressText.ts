import type { z } from 'zod'
import type { AddressRowSchema } from '../contract'
import type { AddressInput } from './validate'

export type SavedAddress = z.infer<typeof AddressRowSchema>

/** "12 Market Road, Kothrud, Pune, 411038": the parts that are filled, in the order a courier reads them. */
export const addressLine = (
  a: Pick<AddressInput, 'line1' | 'city' | 'pincode'> & {
    line2?: string | null
    area?: string | null
  },
): string => [a.line1, a.line2, a.area, a.city, a.pincode].filter(Boolean).join(', ')

/** The 10 digits of a stored number ("919876543210" -> "9876543210"). */
export const shortPhone = (phone: string): string => phone.slice(-10)
