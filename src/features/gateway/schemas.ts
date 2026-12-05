import { z } from 'zod'

/** What `my_gateway()` returns: never a secret, only what the owner may see. null = nothing connected. */
export const GatewaySchema = z
  .object({
    provider: z.enum(['simulator', 'paytm', 'phonepe']),
    mode: z.enum(['test', 'live']),
    merchant_ref: z.string(),
    enabled: z.boolean(),
    connected_at: z.string(),
    tested_at: z.string().nullable(),
  })
  .nullable()
export type Gateway = z.infer<typeof GatewaySchema>

export const TestResultSchema = z.object({ ok: z.boolean(), message: z.string().optional() })

/** Providers the owner can pick today. Paytm is not built yet. */
export const PROVIDERS = [{ id: 'phonepe', label: 'PhonePe Business' }] as const

export type GatewayState = 'off' | 'untested' | 'ready' | 'on'

/** One word for where the connection stands (drives the badge and which buttons are shown). */
export function gatewayState(g: NonNullable<Gateway>): GatewayState {
  if (g.enabled) return 'on'
  return g.tested_at === null ? 'untested' : 'ready'
}
