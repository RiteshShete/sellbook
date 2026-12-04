import { createPhonePe } from './phonepe.ts'
import type { Adapter, ProviderId } from './types.ts'

/** The providers a deployed function can talk to. The simulator is for tests only and is deliberately not here. */
export function realAdapter(id: ProviderId): Adapter | null {
  return id === 'phonepe' ? createPhonePe(fetch) : null
}
