import { describe, expect, it } from 'vitest'
import {
  AdminShopSchema,
  DeletionRequestSchema,
  AdminStatsSchema,
  FREE_DB_BYTES,
  FREE_STORAGE_BYTES,
  fillLevel,
  stuckAt,
} from './adminApi'

describe('AdminShopSchema', () => {
  const row = {
    owner_id: '11111111-1111-4111-8111-111111111111',
    email: null,
    phone: '919000000001',
    shop_name: 'Meera',
    tier: 'pro',
    status: 'active',
    ends_at: '2099-01-01T00:00:00+00:00',
    lifetime: true,
    orders_this_month: 4,
    created_at: '2026-11-01T00:00:00+00:00',
  }

  it('parses a shop row, with an email or a mobile login', () => {
    expect(AdminShopSchema.parse(row).lifetime).toBe(true)
  })

  it('rejects an unknown plan or status', () => {
    expect(() => AdminShopSchema.parse({ ...row, tier: 'gold' })).toThrow()
    expect(() => AdminShopSchema.parse({ ...row, status: 'banned' })).toThrow()
  })
})

describe('fillLevel', () => {
  it('warns from 70% and says full at 100%', () => {
    expect(fillLevel(0, FREE_DB_BYTES)).toBe('ok')
    expect(fillLevel(0.69 * FREE_DB_BYTES, FREE_DB_BYTES)).toBe('ok')
    expect(fillLevel(0.7 * FREE_STORAGE_BYTES, FREE_STORAGE_BYTES)).toBe('warn')
    expect(fillLevel(FREE_STORAGE_BYTES, FREE_STORAGE_BYTES)).toBe('full')
    expect(fillLevel(2 * FREE_STORAGE_BYTES, FREE_STORAGE_BYTES)).toBe('full')
  })
})

describe('AdminStatsSchema', () => {
  it('parses what admin_stats() returns', () => {
    const stats = AdminStatsSchema.parse({
      shops: { total: 3, trial: 1, base: 1, pro: 0, ended: 1 },
      orders: 12,
      pending_requests: 1,
      db_bytes: 9_000_000,
      bill_bytes: 15_728_640,
      asset_bytes: 100_000,
    })
    expect(stats.shops.total).toBe(3)
  })

  it('rejects a response that is not the stats', () => {
    expect(() => AdminStatsSchema.parse({ shops: 3 })).toThrow()
  })
})

describe('stuckAt', () => {
  const ready = {
    owner_id: '11111111-1111-4111-8111-111111111111',
    pay_ok: true,
    has_product: true,
    has_whatsapp: true,
    email_confirmed: true,
    is_published: true,
    orders_total: 0,
    last_order_at: null,
  }
  it('names the first step not done, in the owner guide order', () => {
    expect(stuckAt({ ...ready, is_published: false, has_product: false })).toBe('First product')
    expect(stuckAt({ ...ready, email_confirmed: false, is_published: false })).toBe('Recovery email')
    expect(stuckAt({ ...ready, is_published: false })).toBe('Publish')
  })
  it('is null once the shop is ready for customers', () => {
    expect(stuckAt(ready)).toBeNull()
  })
})

describe('DeletionRequestSchema', () => {
  const row = {
    user_id: '11111111-1111-4111-8111-111111111111',
    requested_at: '2026-12-11T00:00:00+00:00',
    kind: 'customer',
    contact: 'asha@example.com',
    shop_name: null,
  }
  it('parses a customer or an owner request, with or without a contact', () => {
    expect(DeletionRequestSchema.parse(row).kind).toBe('customer')
    expect(DeletionRequestSchema.parse({ ...row, kind: 'owner', contact: null, shop_name: 'Meera' }).kind).toBe('owner')
  })
  it('rejects an unknown kind', () => {
    expect(() => DeletionRequestSchema.parse({ ...row, kind: 'admin' })).toThrow()
  })
})
