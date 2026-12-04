// Edge Function: a signed-in customer starts paying an online order. Returns the provider's checkout address.
//
//   POST /functions/v1/pay-create   { "order_id": "<uuid>", "return_url": "https://.../<shop>/orders/<id>" }
//
// The caller's identity comes from Supabase Auth; begin_online_payment refuses any order that is not theirs, not online, not
// pending, or whose shop has its gateway off. The amount is read from the database, never from the request.
import { credentialsOf, cors, env, json, serviceClient, userOf } from '../_pay/edge.ts'
import { realAdapter } from '../_pay/registry.ts'
import type { ProviderId } from '../_pay/types.ts'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== 'POST') return json(req, 405, { error: 'method not allowed' })
  const db = serviceClient()
  const user = await userOf(db, req)
  if (!user) return json(req, 401, { error: 'sign in first' })

  const body = (await req.json().catch(() => null)) as { order_id?: unknown; return_url?: unknown } | null
  if (!body || typeof body.order_id !== 'string' || !UUID.test(body.order_id) || typeof body.return_url !== 'string') return json(req, 400, { error: 'bad request' })
  // The customer comes back to this app only: no open redirect through our provider account.
  const appOrigin = new URL(env('APP_URL') || 'https://invalid.invalid').origin
  let returnUrl: URL
  try {
    returnUrl = new URL(body.return_url)
  } catch {
    return json(req, 400, { error: 'bad return address' })
  }
  if (returnUrl.origin !== appOrigin) return json(req, 400, { error: 'bad return address' })

  const { data, error } = await db.rpc('begin_online_payment', { p_order: body.order_id, p_customer: user })
  const ctx = data as { owner_id?: string; provider?: ProviderId; provider_order_ref?: string; total_paise?: number } | null
  if (error || !ctx?.owner_id || !ctx.provider || !ctx.provider_order_ref || typeof ctx.total_paise !== 'number') {
    return json(req, 409, { error: 'this order cannot be paid online right now' })
  }
  const adapter = realAdapter(ctx.provider)
  const creds = await credentialsOf(db, ctx.owner_id)
  if (!adapter || !creds || !creds.enabled) return json(req, 409, { error: 'this order cannot be paid online right now' })
  try {
    const { redirectUrl } = await adapter.createPayment({ orderRef: ctx.provider_order_ref, amountPaise: ctx.total_paise, redirectUrl: returnUrl.toString() }, creds)
    return json(req, 200, { redirect_url: redirectUrl })
  } catch (e) {
    console.error('pay-create:', e instanceof Error ? e.message : 'failed')
    return json(req, 502, { error: 'the payment provider could not be reached, try again or choose another way to pay' })
  }
})
