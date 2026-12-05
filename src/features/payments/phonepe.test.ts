import { describe, expect, it } from 'vitest'
import { sha256Hex } from '../../../supabase/functions/_pay/crypto'
import { createPhonePe, parsePhonePeSecret } from '../../../supabase/functions/_pay/phonepe'
import type { Credentials, Fetch } from '../../../supabase/functions/_pay/types'

const SECRET = JSON.stringify({ client_secret: 'cs-123', client_version: '1', webhook_user: 'hook', webhook_pass: 'pass-9' })
const creds = (over: Partial<Credentials> = {}): Credentials => ({ provider: 'phonepe', merchantRef: 'CLIENT_1', secret: SECRET, mode: 'test', enabled: true, ...over })
const REF = 'sb0123456789abcdef0123456789abcdef'

interface Call {
  url: string
  init?: RequestInit
}
/** A fake PhonePe: token endpoint plus whatever the test returns for the other address. */
function fake(other: { status?: number; body: unknown }, token: { status?: number; body: unknown } = { body: { access_token: 'tok-1', token_type: 'O-Bearer' } }) {
  const calls: Call[] = []
  const f: Fetch = async (url, init) => {
    calls.push({ url, init })
    const r = url.includes('oauth/token') ? token : other
    return new Response(JSON.stringify(r.body), { status: r.status ?? 200 })
  }
  return { f, calls }
}

describe('parsePhonePeSecret', () => {
  it('needs all four values', () => {
    expect(parsePhonePeSecret(SECRET)).toMatchObject({ clientSecret: 'cs-123', webhookUser: 'hook' })
    expect(parsePhonePeSecret('{"client_secret":"x"}')).toBeNull()
    expect(parsePhonePeSecret('not json')).toBeNull()
  })
})

describe('PhonePe adapter', () => {
  it('gets a token with the client credentials, from the sandbox host in test mode and the live host in live mode', async () => {
    const t = fake({ body: {} })
    await createPhonePe(t.f).testConnection(creds())
    expect(t.calls[0]?.url).toBe('https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token')
    expect(String(t.calls[0]?.init?.body)).toBe('client_id=CLIENT_1&client_version=1&client_secret=cs-123&grant_type=client_credentials')
    const live = fake({ body: {} })
    await createPhonePe(live.f).testConnection(creds({ mode: 'live' }))
    expect(live.calls[0]?.url).toBe('https://api.phonepe.com/apis/identity-manager/v1/oauth/token')
  })
  it('explains a refused token and broken keys', async () => {
    const bad = fake({ body: {} }, { status: 401, body: { code: 'UNAUTHORIZED' } })
    await expect(createPhonePe(bad.f).testConnection(creds())).rejects.toThrow(/did not accept/)
    await expect(createPhonePe(fake({ body: {} }).f).testConnection(creds({ secret: 'plain-text-secret' }))).rejects.toThrow(/incomplete/)
  })

  it('reads a completed order: paid, paise amount, the attempt that completed, its time', async () => {
    const t = fake({ body: { orderId: 'OM1', state: 'COMPLETED', amount: 15050, paymentDetails: [
      { transactionId: 'TX-FAILED', state: 'FAILED', timestamp: 1_780_000_000_000 },
      { transactionId: 'TX-OK', paymentMode: 'UPI_INTENT', state: 'COMPLETED', timestamp: 1_780_000_100_000, amount: 15050 },
    ] } })
    const s = await createPhonePe(t.f).fetchStatus(REF, creds())
    expect(s).toEqual({ state: 'paid', orderRef: REF, amountPaise: 15050, currency: 'INR', txnId: 'TX-OK', paidAt: new Date(1_780_000_100_000).toISOString() })
    expect(t.calls[1]?.url).toBe(`https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order/${REF}/status?details=true`)
    expect((t.calls[1]?.init?.headers as Record<string, string>).Authorization).toBe('O-Bearer tok-1')
  })
  it('maps pending and failed, accepts second-width timestamps and a string amount, and never invents an amount', async () => {
    const adapter = (body: unknown) => createPhonePe(fake({ body }).f)
    expect((await adapter({ state: 'PENDING', amount: 100, paymentDetails: [] }).fetchStatus(REF, creds())).state).toBe('pending')
    expect((await adapter({ state: 'FAILED', amount: 100 }).fetchStatus(REF, creds())).state).toBe('failed')
    const secs = await adapter({ state: 'COMPLETED', amount: '15050', paymentDetails: [{ state: 'COMPLETED', transactionId: 'T', timestamp: 1_780_000_000 }] }).fetchStatus(REF, creds())
    expect(secs).toMatchObject({ amountPaise: 15050, paidAt: new Date(1_780_000_000_000).toISOString() })
    expect((await adapter({ state: 'COMPLETED', amount: 150.5 }).fetchStatus(REF, creds())).amountPaise).toBe(-1)
  })
  it('throws when PhonePe answers with an error (so the webhook is retried, not guessed)', async () => {
    await expect(createPhonePe(fake({ status: 500, body: { code: 'INTERNAL_SERVER_ERROR' } }).f).fetchStatus(REF, creds())).rejects.toThrow(/status check failed/)
  })

  it('starts a hosted payment in paise and returns the redirect address', async () => {
    const t = fake({ body: { orderId: 'OM1', state: 'PENDING', redirectUrl: 'https://mercury.phonepe.com/transact/x' } })
    const r = await createPhonePe(t.f).createPayment({ orderRef: REF, amountPaise: 15050, redirectUrl: 'https://app.test/shop/orders/1' }, creds())
    expect(r.redirectUrl).toBe('https://mercury.phonepe.com/transact/x')
    expect(JSON.parse(String(t.calls[1]?.init?.body))).toEqual({
      merchantOrderId: REF, amount: 15050, expireAfter: 1800, paymentFlow: { type: 'PG_CHECKOUT', merchantUrls: { redirectUrl: 'https://app.test/shop/orders/1' } },
    })
    await expect(createPhonePe(fake({ status: 400, body: { code: 'BAD_REQUEST' } }).f).createPayment({ orderRef: REF, amountPaise: 100, redirectUrl: 'https://a.test/' }, creds())).rejects.toThrow(/could not start/)
  })

  describe('webhook', () => {
    const body = JSON.stringify({ event: 'checkout.order.completed', payload: { merchantOrderId: REF, state: 'COMPLETED', amount: 15050 } })
    const adapter = createPhonePe(fake({ body: {} }).f)
    it('takes the order reference from the body only to pick the shop', () => {
      expect(adapter.peekOrderRef(body)).toBe(REF)
      expect(adapter.peekOrderRef('{"payload":{"merchantOrderId":"../etc"}}')).toBeNull()
      expect(adapter.peekOrderRef('nope')).toBeNull()
    })
    it('accepts the SHA256(username:password) header (with or without a prefix) and rejects anything else', async () => {
      const good = await sha256Hex('hook:pass-9')
      const expected = { eventId: `${REF}:COMPLETED`, orderRef: REF }
      expect(await adapter.verifyWebhook({ authorization: good }, body, creds(), 0)).toEqual(expected)
      expect(await adapter.verifyWebhook({ authorization: `SHA256 ${good.toUpperCase()}` }, body, creds(), 0)).toEqual(expected)
      expect(await adapter.verifyWebhook({ authorization: await sha256Hex('hook:wrong') }, body, creds(), 0)).toBeNull()
      expect(await adapter.verifyWebhook({}, body, creds(), 0)).toBeNull()
      expect(await adapter.verifyWebhook({ authorization: good }, body, creds({ secret: 'plain-text-secret' }), 0)).toBeNull()
    })
  })
})
