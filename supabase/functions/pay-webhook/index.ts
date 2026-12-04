// Edge Function: the payment gateway tells us a payment happened. Public address (the gateway calls it), so it trusts NOTHING in the
// request: it finds the shop from the order reference, checks the signature with THAT shop's secret, asks the provider itself for
// the order's real status, and only then calls provider_confirm_payment (which checks everything again).
//
//   POST /functions/v1/pay-webhook/<provider>      e.g. .../pay-webhook/phonepe   (set this address in the provider's dashboard)
//
// Deploy with JWT verification OFF (the provider has no Supabase login):  supabase functions deploy pay-webhook --no-verify-jwt
// Env: SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY are injected by Supabase. Nothing else is needed.
import { dbDeps, env, serviceClient } from '../_pay/edge.ts'
import { handleWebhook } from '../_pay/handler.ts'
import type { ProviderId } from '../_pay/types.ts'

const PROVIDERS = new Set<string>(['phonepe', 'paytm'])

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  if (!env('SUPABASE_URL') || !env('SUPABASE_SERVICE_ROLE_KEY')) return new Response('not configured', { status: 500 })
  const provider = new URL(req.url).pathname.split('/').filter(Boolean).pop() ?? ''
  if (!PROVIDERS.has(provider)) return new Response('unknown provider', { status: 404 })

  const raw = await req.text()
  if (raw.length > 64_000) return new Response('too large', { status: 413 })
  const headers: Record<string, string> = {}
  req.headers.forEach((v, k) => {
    headers[k.toLowerCase()] = v
  })
  const result = await handleWebhook(dbDeps(serviceClient()), provider as ProviderId, headers, raw)
  return new Response(result.body, { status: result.status })
})
