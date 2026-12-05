import { safeEqual, sha256Hex } from './crypto.ts'
import type { Adapter, Credentials, Fetch, ProviderStatus, WebhookEvent } from './types.ts'

// PhonePe Payment Gateway, Standard Checkout v2. Written from PhonePe's published developer docs (Dec 2026) and NOT yet run
// against a real sandbox: field names and the webhook header format must be confirmed with a sandbox account before any shop
// uses it. Everything that depends on that is marked "unverified".
//
// What the shop pastes in the app (Settings > Online payments), kept as one Vault secret:
//   merchant id field -> PhonePe "Client ID"
//   secret field      -> JSON: {"client_secret":"...","client_version":"1","webhook_user":"...","webhook_pass":"..."}
//   (webhook_user / webhook_pass are the username and password the shop typed into PhonePe's webhook settings.)

interface PhonePeSecret {
  clientSecret: string
  clientVersion: string
  webhookUser: string
  webhookPass: string
}

export function parsePhonePeSecret(raw: string): PhonePeSecret | null {
  try {
    const v: unknown = JSON.parse(raw)
    if (typeof v !== 'object' || v === null) return null
    const o = v as Record<string, unknown>
    const [cs, cv, wu, wp] = [o.client_secret, o.client_version, o.webhook_user, o.webhook_pass]
    if (typeof cs !== 'string' || typeof cv !== 'string' || typeof wu !== 'string' || typeof wp !== 'string') return null
    if (!cs || !cv || !wu || !wp) return null
    return { clientSecret: cs, clientVersion: cv, webhookUser: wu, webhookPass: wp }
  } catch {
    return null
  }
}

const HOSTS = {
  test: { token: 'https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token', pg: 'https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2' },
  live: { token: 'https://api.phonepe.com/apis/identity-manager/v1/oauth/token', pg: 'https://api.phonepe.com/apis/pg/checkout/v2' },
} as const

const asRecord = (v: unknown): Record<string, unknown> | null => (typeof v === 'object' && v !== null ? (v as Record<string, unknown>) : null)

/** Epoch seconds or milliseconds (PhonePe samples show both widths) to an ISO string, or null. */
function epochToIso(v: unknown): string | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN
  if (!Number.isFinite(n) || n <= 0) return null
  return new Date(n >= 1e12 ? n : n * 1000).toISOString()
}

/** Paise as PhonePe reports them (a number in samples, a string in the parameter table). Null unless a whole number. */
function paise(v: unknown): number | null {
  const n = typeof v === 'number' ? v : typeof v === 'string' && /^\d+$/.test(v) ? Number(v) : NaN
  return Number.isSafeInteger(n) && n >= 0 ? n : null
}

export function createPhonePe(fetchFn: Fetch): Adapter {
  const secretOf = (c: Credentials): PhonePeSecret => {
    const s = parsePhonePeSecret(c.secret)
    if (!s) throw new Error('the PhonePe keys are incomplete: client secret, client version and webhook user and password are needed')
    return s
  }

  async function token(c: Credentials): Promise<string> {
    const s = secretOf(c)
    const res = await fetchFn(HOSTS[c.mode].token, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: c.merchantRef, client_version: s.clientVersion, client_secret: s.clientSecret, grant_type: 'client_credentials' }).toString(),
    })
    const body = asRecord(await res.json().catch(() => null))
    if (!res.ok || !body || typeof body.access_token !== 'string' || body.access_token === '') {
      throw new Error('PhonePe did not accept the client id and secret')
    }
    return body.access_token
  }

  return {
    id: 'phonepe',

    // Event shape per PhonePe's webhook page: { event, payload: { merchantOrderId, state, ... } }.
    peekOrderRef(raw) {
      try {
        const root = asRecord(JSON.parse(raw))
        const payload = asRecord(root?.payload)
        return typeof payload?.merchantOrderId === 'string' && /^[A-Za-z0-9_-]{8,64}$/.test(payload.merchantOrderId) ? payload.merchantOrderId : null
      } catch {
        return null
      }
    },

    // unverified: the "SHA" method says Authorization = SHA256(username:password). Some docs call it Basic auth, so a leading
    // "SHA256 " is tolerated. There is no timestamp in this scheme: replays are harmless because the order is re-queried and
    // the event id (order + state) is stored once.
    async verifyWebhook(headers, rawBody, creds): Promise<WebhookEvent | null> {
      const s = parsePhonePeSecret(creds.secret)
      const orderRef = this.peekOrderRef(rawBody)
      if (!s || !orderRef) return null
      const got = (headers['authorization'] ?? '').trim().replace(/^sha256[ =:]*/i, '').toLowerCase()
      if (!safeEqual(got, await sha256Hex(`${s.webhookUser}:${s.webhookPass}`))) return null
      const state = asRecord(asRecord(JSON.parse(rawBody))?.payload)?.state
      return { eventId: `${orderRef}:${typeof state === 'string' ? state : 'unknown'}`, orderRef }
    },

    async fetchStatus(orderRef, creds): Promise<ProviderStatus> {
      const t = await token(creds)
      const res = await fetchFn(`${HOSTS[creds.mode].pg}/order/${encodeURIComponent(orderRef)}/status?details=true`, {
        headers: { 'Content-Type': 'application/json', Authorization: `O-Bearer ${t}` },
      })
      const body = asRecord(await res.json().catch(() => null))
      if (!res.ok || !body) throw new Error('PhonePe status check failed')
      const state = body.state === 'COMPLETED' ? 'paid' : body.state === 'FAILED' ? 'failed' : 'pending'
      const attempts = Array.isArray(body.paymentDetails) ? body.paymentDetails.map(asRecord) : []
      const done = attempts.find((a) => a?.state === 'COMPLETED')
      return {
        state,
        orderRef: typeof body.merchantOrderId === 'string' ? body.merchantOrderId : orderRef, // not always in the reply: we asked for this one
        amountPaise: paise(body.amount) ?? -1, // -1 never matches an order total
        currency: typeof body.currency === 'string' ? body.currency : 'INR', // unverified: PhonePe is INR only, the reply may omit it
        txnId: typeof done?.transactionId === 'string' ? done.transactionId : null,
        paidAt: epochToIso(done?.timestamp),
      }
    },

    async createPayment({ orderRef, amountPaise, redirectUrl }, creds) {
      const t = await token(creds)
      const res = await fetchFn(`${HOSTS[creds.mode].pg}/pay`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `O-Bearer ${t}` },
        body: JSON.stringify({
          merchantOrderId: orderRef,
          amount: amountPaise, // paise, minimum 100
          expireAfter: 1800,
          paymentFlow: { type: 'PG_CHECKOUT', merchantUrls: { redirectUrl } },
        }),
      })
      const body = asRecord(await res.json().catch(() => null))
      if (!res.ok || typeof body?.redirectUrl !== 'string') throw new Error('PhonePe could not start the payment')
      return { redirectUrl: body.redirectUrl }
    },

    async testConnection(creds) {
      await token(creds)
    },
  }
}
