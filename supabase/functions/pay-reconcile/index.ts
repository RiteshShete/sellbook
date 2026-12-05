// Edge Function: the catch-up for missed gateway notifications. Called every 5 minutes by the database (pg_cron + pg_net) with a
// shared secret, never by the app. It asks each provider about the shop's unpaid online orders and confirms the ones that are paid,
// with the same checks as pay-webhook.
//
// Secrets (supabase secrets set ...):   PAY_RECONCILE_SECRET   same value as the Vault secret "pay_reconcile_secret"
// Vault (SQL editor):  select vault.create_secret('https://<project-ref>.supabase.co/functions/v1/pay-reconcile', 'pay_reconcile_url');
//                      select vault.create_secret('<same long random text>', 'pay_reconcile_secret');
// Deploy with JWT verification OFF:  supabase functions deploy pay-reconcile --no-verify-jwt
import { safeEqual } from '../_pay/crypto.ts'
import { dbDeps, env, serviceClient } from '../_pay/edge.ts'
import { reconcile, type PendingOrder } from '../_pay/reconcile.ts'
import type { ProviderId } from '../_pay/types.ts'

const PROVIDERS = new Set(['phonepe', 'paytm', 'simulator'])
const rec = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null)

Deno.serve(async (req) => {
  if (req.method !== 'POST') return new Response('method not allowed', { status: 405 })
  const secret = env('PAY_RECONCILE_SECRET')
  if (!secret || !safeEqual(req.headers.get('x-reconcile-secret') ?? '', secret)) return new Response('forbidden', { status: 403 })

  const db = serviceClient()
  const { data, error } = await db.rpc('pending_online_orders', { p_limit: 30 })
  if (error || !Array.isArray(data)) return new Response('could not list orders', { status: 500 })
  const orders: PendingOrder[] = []
  for (const row of data) {
    const o = rec(row)
    if (!o || typeof o.order_id !== 'string' || typeof o.owner_id !== 'string' || typeof o.total_paise !== 'number') continue
    if (typeof o.provider !== 'string' || !PROVIDERS.has(o.provider) || !Array.isArray(o.refs)) continue
    orders.push({ orderId: o.order_id, ownerId: o.owner_id, provider: o.provider as ProviderId, totalPaise: o.total_paise, refs: o.refs.filter((r): r is string => typeof r === 'string') })
  }
  const result = await reconcile(dbDeps(db), orders)
  await db.rpc('mark_payments_checked', { p_orders: orders.map((o) => o.orderId) })
  return new Response(JSON.stringify(result), { headers: { 'Content-Type': 'application/json' } })
})
