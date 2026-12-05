import { describe, expect, it } from 'vitest'
import { buildPhonePeSecret, webhookUrl } from './phonepeForm'
import { GatewaySchema, gatewayState } from './schemas'

const good = { clientId: 'M2306160483220675579140', clientSecret: 'secret-value', clientVersion: '1', webhookUser: 'shopuser', webhookPass: 'long-password' }

describe('buildPhonePeSecret', () => {
  it('puts the Client ID in the merchant id and everything else in one JSON secret', () => {
    const r = buildPhonePeSecret({ ...good, clientSecret: ' secret-value ' })
    expect(r).toMatchObject({ ok: true, merchantRef: 'M2306160483220675579140' })
    expect(r.ok && JSON.parse(r.secret)).toEqual({ client_secret: 'secret-value', client_version: '1', webhook_user: 'shopuser', webhook_pass: 'long-password' })
  })
  it('names every field that is wrong', () => {
    const r = buildPhonePeSecret({ clientId: 'a b', clientSecret: 'x', clientVersion: 'one', webhookUser: '', webhookPass: 'short' })
    expect(r.ok).toBe(false)
    expect(!r.ok && Object.keys(r.errors).sort()).toEqual(['clientId', 'clientSecret', 'clientVersion', 'webhookPass', 'webhookUser'])
  })
})

describe('webhookUrl', () => {
  it('builds the function address without a double slash', () => {
    expect(webhookUrl('https://abc.supabase.co/', 'phonepe')).toBe('https://abc.supabase.co/functions/v1/pay-webhook/phonepe')
  })
})

describe('gateway view', () => {
  const g = { provider: 'phonepe', mode: 'test', merchant_ref: 'M1', enabled: false, connected_at: '2026-12-05T00:00:00Z', tested_at: null } as const
  it('reads null (nothing connected) and a connection', () => {
    expect(GatewaySchema.parse(null)).toBeNull()
    expect(GatewaySchema.parse(g)).toEqual(g)
  })
  it('says where the connection stands', () => {
    expect(gatewayState(g)).toBe('untested')
    expect(gatewayState({ ...g, tested_at: '2026-12-05T01:00:00Z' })).toBe('ready')
    expect(gatewayState({ ...g, tested_at: '2026-12-05T01:00:00Z', enabled: true })).toBe('on')
  })
})
