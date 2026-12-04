// Edge Function: the owner's "Test connection" button. Asks the provider to accept the saved keys and, if it does, records that
// (the gateway cannot be switched on before this has passed). The keys never leave the server.
//
//   POST /functions/v1/pay-test        (signed in as the shop owner)
import { credentialsOf, cors, json, serviceClient, userOf } from '../_pay/edge.ts'
import { realAdapter } from '../_pay/registry.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) })
  if (req.method !== 'POST') return json(req, 405, { error: 'method not allowed' })
  const db = serviceClient()
  const user = await userOf(db, req)
  if (!user) return json(req, 401, { error: 'sign in first' })
  const creds = await credentialsOf(db, user) // the caller's own shop only: the id comes from the checked login
  if (!creds) return json(req, 404, { error: 'connect a gateway first' })
  const adapter = realAdapter(creds.provider)
  if (!adapter) return json(req, 400, { error: 'this provider is not available yet' })
  try {
    await adapter.testConnection(creds)
  } catch (e) {
    return json(req, 200, { ok: false, message: e instanceof Error ? e.message : 'the provider did not accept the keys' })
  }
  await db.rpc('mark_gateway_tested', { p_owner: user })
  return json(req, 200, { ok: true })
})
