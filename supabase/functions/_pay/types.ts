// Online payments core: pure TypeScript (no Deno imports) so Vitest can test it. The Edge Functions wire these to the database
// and to the real providers. Money is integer paise everywhere in here.

export type ProviderId = 'simulator' | 'paytm' | 'phonepe'

export interface Credentials {
  provider: ProviderId
  merchantRef: string
  secret: string
  mode: 'test' | 'live'
  enabled: boolean
}

/** What the provider itself says about one order (never taken from a webhook body). */
export interface ProviderStatus {
  state: 'pending' | 'paid' | 'failed'
  orderRef: string
  amountPaise: number
  currency: string
  txnId: string | null
  paidAt: string | null
}

export interface WebhookEvent {
  eventId: string
  orderRef: string
}

export interface Adapter {
  id: ProviderId
  /** The order reference in a webhook body, only to pick the shop (and so the key). Nothing in it is trusted. */
  peekOrderRef(rawBody: string): string | null
  /** Signature and freshness against the shop's secret. Null when anything is off. */
  verifyWebhook(headers: Record<string, string>, rawBody: string, creds: Credentials, nowMs: number): Promise<WebhookEvent | null>
  /** Ask the provider's own status API. May throw on network errors. */
  fetchStatus(orderRef: string, creds: Credentials): Promise<ProviderStatus>
  /** Start a hosted payment; the customer is sent to the returned address. */
  createPayment(args: { orderRef: string; amountPaise: number; redirectUrl: string }, creds: Credentials): Promise<{ redirectUrl: string }>
  /** Cheap proof that the keys are accepted (the "Test connection" button). Throws a readable Error when not. */
  testConnection(creds: Credentials): Promise<void>
}

export type Fetch = (url: string, init?: RequestInit) => Promise<Response>

export interface OrderToPay {
  orderId: string
  ownerId: string
  provider: ProviderId
  totalPaise: number
}

export interface ConfirmArgs {
  orderId: string
  provider: ProviderId
  eventId: string
  txnId: string
  /** Rupees with two decimals, e.g. "150.00" (the database column is numeric). */
  amount: string
  currency: string
  paidAt: string
}

export interface Deps {
  adapter(provider: ProviderId): Adapter | null
  lookupOrder(orderRef: string): Promise<OrderToPay | null>
  credentials(ownerId: string): Promise<Credentials | null>
  confirm(args: ConfirmArgs): Promise<{ ok: boolean; reason: string }>
  now(): number
}
