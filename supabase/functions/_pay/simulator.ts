import { hmacHex, safeEqual } from './crypto.ts'
import type { Adapter, Credentials, ProviderStatus, WebhookEvent } from './types.ts'

/** The pretend gateway's books: what each order reference would say if the provider were asked. Tests fill it. */
export class SimulatorLedger {
  readonly orders = new Map<string, ProviderStatus>()
}

const MAX_AGE_SEC = 5 * 60

/** Header "t=<unix seconds>,v1=<hex hmac of t.body>" (the same scheme most gateways use), signed with the shop's secret. */
export async function signSimulatorBody(secret: string, body: string, unixSec: number): Promise<string> {
  return `t=${unixSec},v1=${await hmacHex(secret, `${unixSec}.${body}`)}`
}

function parseBody(raw: string): { event_id: string; order_ref: string } | null {
  try {
    const v: unknown = JSON.parse(raw)
    if (typeof v !== 'object' || v === null) return null
    const o = v as Record<string, unknown>
    return typeof o.event_id === 'string' && typeof o.order_ref === 'string' ? { event_id: o.event_id, order_ref: o.order_ref } : null
  } catch {
    return null
  }
}

/** A provider for development and tests: no account needed, same safety rules as a real one. */
export function createSimulator(ledger: SimulatorLedger): Adapter {
  return {
    id: 'simulator',
    peekOrderRef: (raw) => parseBody(raw)?.order_ref ?? null,
    async verifyWebhook(headers, rawBody, creds: Credentials, nowMs): Promise<WebhookEvent | null> {
      const header = headers['x-sim-signature'] ?? ''
      const m = /^t=(\d{1,12}),v1=([0-9a-f]{64})$/.exec(header)
      const body = parseBody(rawBody)
      const [, ts, sig] = m ?? []
      if (!ts || !sig || !body) return null
      const t = Number(ts)
      if (Math.abs(nowMs / 1000 - t) > MAX_AGE_SEC) return null // stale or from the future: replay protection
      if (!safeEqual(sig, await hmacHex(creds.secret, `${t}.${rawBody}`))) return null
      return { eventId: body.event_id, orderRef: body.order_ref }
    },
    async fetchStatus(orderRef): Promise<ProviderStatus> {
      const s = ledger.orders.get(orderRef)
      if (!s) throw new Error('unknown order')
      return s
    },
    async createPayment({ orderRef }) {
      return { redirectUrl: `https://simulator.invalid/pay/${orderRef}` }
    },
    async testConnection(creds) {
      if (creds.secret.length < 8) throw new Error('the simulator needs a secret of at least 8 characters')
    },
  }
}
