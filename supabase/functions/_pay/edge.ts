// Shared wiring for the pay-* Edge Functions (Deno only; the logic lives in the pure modules next to this file).
// The database key comes from Supabase itself (injected into every function): it is NOT in the repo and NOT a function secret.
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2'
import type { Credentials, Deps, OrderToPay, ProviderId } from './types.ts'
import { realAdapter } from './registry.ts'

export const env = (name: string) => Deno.env.get(name) ?? ''

export function serviceClient(): SupabaseClient {
  return createClient(env('SUPABASE_URL'), env('SUPABASE_SERVICE_ROLE_KEY'), { auth: { persistSession: false } })
}

/** Browser calls come from the app only: the one allowed origin is the app's own (APP_URL, e.g. https://riteshshete.github.io/sellbook). */
export function cors(_req: Request): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': new URL(env('APP_URL') || 'https://invalid.invalid').origin,
    'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  }
}

export const json = (req: Request, status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } })

/** The signed-in user behind a request, checked by Supabase Auth (never read from an unchecked token). */
export async function userOf(db: SupabaseClient, req: Request): Promise<string | null> {
  const token = (req.headers.get('authorization') ?? '').replace(/^Bearer\s+/i, '')
  if (!token) return null
  const { data, error } = await db.auth.getUser(token)
  return error || !data.user ? null : data.user.id
}

const asRecord = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null)

export function parseCredentials(v: unknown): Credentials | null {
  const o = asRecord(v)
  if (!o || typeof o.secret !== 'string' || typeof o.merchant_ref !== 'string') return null
  if (o.provider !== 'phonepe' && o.provider !== 'paytm' && o.provider !== 'simulator') return null
  if (o.mode !== 'test' && o.mode !== 'live') return null
  return { provider: o.provider, merchantRef: o.merchant_ref, secret: o.secret, mode: o.mode, enabled: o.enabled === true }
}

export async function credentialsOf(db: SupabaseClient, owner: string): Promise<Credentials | null> {
  const { data } = await db.rpc('gateway_credentials', { p_owner: owner })
  return parseCredentials(data)
}

export function dbDeps(db: SupabaseClient): Deps {
  return {
    adapter: realAdapter,
    async lookupOrder(orderRef): Promise<OrderToPay | null> {
      const { data } = await db.rpc('order_by_provider_ref', { p_ref: orderRef })
      const o = asRecord(data)
      if (!o || typeof o.order_id !== 'string' || typeof o.owner_id !== 'string' || typeof o.total_paise !== 'number') return null
      if (o.provider !== 'phonepe' && o.provider !== 'paytm' && o.provider !== 'simulator') return null
      return { orderId: o.order_id, ownerId: o.owner_id, provider: o.provider as ProviderId, totalPaise: o.total_paise }
    },
    credentials: (owner) => credentialsOf(db, owner),
    async confirm(a) {
      const { data, error } = await db.rpc('provider_confirm_payment', {
        p_order: a.orderId, p_provider: a.provider, p_event_id: a.eventId, p_txn_id: a.txnId, p_amount: a.amount, p_currency: a.currency, p_paid_at: a.paidAt,
      })
      if (error) return { ok: false, reason: error.code ?? 'database_error' }
      const r = asRecord(data)
      return { ok: r?.ok === true, reason: typeof r?.reason === 'string' ? r.reason : 'unknown' }
    },
    now: () => Date.now(),
  }
}
