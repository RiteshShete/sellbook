import type { Page, Route } from '@playwright/test'

/**
 * A fake Supabase for screenshots and accessibility runs. EVERY request to the API origin is
 * answered here, so nothing reaches a real project and no real order, product or bill is read or
 * written. All names below are test data (Devanagari + English).
 */
export const API = 'http://localhost:54321'

const id = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`
const OWNER = id(1)
const TODAY = new Date().toISOString().slice(0, 10)
const day = (offset: number) =>
  new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10)

export interface MockOptions {
  /** Test categories; the real app starts with none. */
  categories?: { id: string; name: string; sort_order: number }[]
}

export const TEST_CATEGORIES = [
  { id: id(901), name: 'पीठे (Flours)', sort_order: 0 },
  { id: id(902), name: 'भाजणी व मिक्स (Mixes)', sort_order: 1 },
]

const variant = (
  n: number,
  product: number,
  name: string,
  price: number,
  size: [number, 'g' | 'ml' | 'pcs'] | null,
  sort: number,
) => ({
  id: id(n),
  product_id: id(product),
  name,
  price,
  cost_price: null,
  size_amount: size ? size[0] : null,
  size_unit: size ? size[1] : null,
  sort_order: sort,
  is_active: true,
  deleted_at: null,
})

const products = (cats: boolean) => [
  {
    id: id(101),
    name: 'Modak Pith',
    sort_order: 0,
    is_active: true,
    category_id: cats ? TEST_CATEGORIES[0]?.id : null,
    variants: [variant(201, 101, '500 g', 60, [500, 'g'], 0)],
  },
  {
    id: id(102),
    name: 'उपवास भाजणी',
    sort_order: 0,
    is_active: true,
    category_id: cats ? TEST_CATEGORIES[1]?.id : null,
    variants: [
      variant(202, 102, 'Retail', 150, [500, 'g'], 0),
      variant(203, 102, 'Wholesale', 1350, [5000, 'g'], 1),
    ],
  },
  {
    id: id(103),
    name: 'कण्हेरी',
    sort_order: 0,
    is_active: true,
    category_id: cats ? TEST_CATEGORIES[1]?.id : null,
    variants: [variant(204, 103, 'Retail', 90, [250, 'g'], 0)],
  },
  {
    id: id(104),
    name: 'राजगिरा पीठ',
    sort_order: 0,
    is_active: true,
    category_id: cats ? TEST_CATEGORIES[0]?.id : null,
    variants: [variant(205, 104, 'Retail', 130, [500, 'g'], 0)],
  },
  {
    id: id(105),
    name: 'वडे पीठ',
    sort_order: 0,
    is_active: true,
    category_id: null,
    variants: [
      variant(206, 105, 'Retail', 110, [500, 'g'], 0),
      variant(207, 105, 'Retail', 200, [1000, 'g'], 1),
    ],
  },
]

const item = (n: number, order: number, product: string, v: string, price: number, qty: number, size: [number, 'g'] | null, pos: number) => ({
  id: id(n),
  order_id: id(order),
  variant_id: null,
  product_name: product,
  variant_name: v,
  unit_price: price,
  quantity: qty,
  line_total: price * qty,
  position: pos,
  size_amount: size ? size[0] : null,
  size_unit: size ? size[1] : null,
})

const order = (
  n: number,
  no: number,
  status: 'new' | 'ready' | 'delivered',
  name: string,
  phone: string | null,
  due: string | null,
  items: ReturnType<typeof item>[],
  paid = false,
) => ({
  id: id(n),
  order_no: no,
  customer_name: name,
  customer_phone: phone,
  order_date: TODAY,
  due_date: due,
  notes: null,
  status,
  payment_status: paid ? 'paid' : 'pending',
  payment_mode: paid ? 'online' : null,
  discount: 0,
  total: items.reduce((s, i) => s + i.line_total, 0),
  bill_no: null,
  bill_prefix: null,
  version_no: 1,
  created_at: new Date().toISOString(),
  ready_at: status === 'ready' ? new Date().toISOString() : null,
  delivered_at: status === 'delivered' ? new Date().toISOString() : null,
  paid_at: paid ? new Date().toISOString() : null,
  cancelled_at: null,
  cancelled_from: null,
  deleted_at: null,
  order_items: items,
})

export const LONG_NAME = 'सौ. सुनंदा श्रीकांत कुलकर्णी आणि कुटुंब, पुणे'

const ago = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
const aud = (n: number, min: number, entity: string, entityId: string, action: string, summary: string) => ({
  id: n, created_at: ago(min), entity, entity_id: entityId, action, summary,
})
export const PRODUCT_ID = id(601)
export const VARIANT_ID = id(602)
export const AUDIT = [
  aud(9, 5, 'order', id(302), 'status', '#14 Asha Patil: Status: new → ready'),
  aud(8, 30, 'bill', id(301), 'bill', `#15 ${LONG_NAME}: bill no. 1, revision 1`),
  aud(7, 31, 'order', id(301), 'payment', `#15 ${LONG_NAME}: Payment: paid (online)`),
  aud(6, 90, 'variant', VARIANT_ID, 'update', 'Variant Retail updated'),
  aud(5, 200, 'product', PRODUCT_ID, 'create', 'Product Modak Pith added'),
  aud(4, 1500, 'order', id(303), 'create', '#13 राहुल देशपांडे: Order created'),
  aud(3, 1600, 'settings', id(1), 'update', 'Settings updated'),
]

export const ORDERS = [
  order(301, 15, 'ready', LONG_NAME, '919876543210', day(1), [
    item(401, 301, 'उपवास भाजणी', 'Retail', 150, 2, [500, 'g'], 0),
    item(402, 301, 'Modak Pith', '500 g', 60, 5, [500, 'g'], 1),
    item(403, 301, 'वडे पीठ', 'Retail', 200, 1, [1000, 'g'], 2),
  ]),
  order(302, 14, 'new', 'Asha Patil', '919123456780', TODAY, [
    item(404, 302, 'कण्हेरी', 'Retail', 90, 4, [250, 'g'], 0),
  ]),
  order(303, 13, 'new', 'राहुल देशपांडे', null, day(-1), [
    item(405, 303, 'राजगिरा पीठ', 'Retail', 130, 3, [500, 'g'], 0),
    item(406, 303, 'Modak Pith', '500 g', 60, 2, [500, 'g'], 1),
  ]),
  order(304, 12, 'ready', 'Meera Joshi', '919000011122', day(2), [
    item(407, 304, 'उपवास भाजणी', 'Wholesale', 1350, 1, [5000, 'g'], 0),
  ], true),
]

/** An unpublished shop that still needs a WhatsApp number (shows the set-up checklist). */
const SHOP = {
  slug: 'demo-shop',
  tagline: null,
  banner_text: null,
  city: null,
  fssai_no: null,
  delivery_note: null,
  closed_message: null,
  whatsapp: null,
  logo_path: null,
  is_published: false,
  ever_published: false,
  accepts_orders: true,
  delivery_mode: 'both',
  delivery_fee: 40,
  min_order: 0,
  free_delivery_above: null,
  lead_time_hours: 0,
  pay_upi: false,
  pay_cod: true,
}

const SETTINGS = {
  id: id(2),
  owner_id: OWNER,
  shop_name: 'Test Shop',
  shop_address: 'Pune',
  shop_phone: '9876543210',
  upi_id: null,
  qr_path: null,
  logo_path: null,
  bill_prefix: 'INV',
  next_bill_no: 1,
  bill_footer: null,
}

const PENDING = [
  { id: id(310), order_no: 9, bill_no: null, customer_name: 'Test Customer A', customer_phone: null, total: 300, delivered_at: new Date().toISOString(), age_days: 3, bucket: '0-7' },
  { id: id(311), order_no: 8, bill_no: null, customer_name: 'Test Customer B', customer_phone: null, total: 300, delivered_at: new Date().toISOString(), age_days: 12, bucket: '8-30' },
]

const ANALYTICS = {
  month: TODAY.slice(0, 7),
  sales: 4200,
  orders: 6,
  units: 21,
  aov: 700,
  collected: 3600,
  collected_online: 2400,
  collected_cash: 1200,
  outstanding_total: 600,
  outstanding_count: 2,
  by_product: [],
  by_variant: [],
  daily: [],
}

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': '*',
}

function jwt(): string {
  const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
  return `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: OWNER, role: 'authenticated', exp: 4_102_444_800 })}.sig`
}

const USER = {
  id: OWNER,
  aud: 'authenticated',
  role: 'authenticated',
  email: 'owner@example.test',
  app_metadata: {},
  user_metadata: {},
  created_at: new Date().toISOString(),
}

/** Puts a fake signed-in session in storage before the app starts. */
export async function signIn(page: Page): Promise<void> {
  const session = {
    access_token: jwt(),
    token_type: 'bearer',
    expires_in: 3600,
    expires_at: 4_102_444_800,
    refresh_token: 'test-refresh',
    user: USER,
  }
  await page.addInitScript((s) => {
    localStorage.setItem('sb-localhost-auth-token', JSON.stringify(s))
  }, session)
}

export async function mockApi(page: Page, opts: MockOptions = {}): Promise<void> {
  const cats = opts.categories ?? []
  await page.route(`${API}/**`, async (route: Route) => {
    const req = route.request()
    const url = new URL(req.url())
    const json = (body: unknown, status = 200) =>
      route.fulfill({ status, headers: { ...CORS, 'content-type': 'application/json' }, body: JSON.stringify(body) })
    if (req.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const path = url.pathname
    if (path.startsWith('/auth/v1/user')) return json(USER)
    if (path.startsWith('/auth/v1/token')) {
      return json({ access_token: jwt(), token_type: 'bearer', expires_in: 3600, expires_at: 4_102_444_800, refresh_token: 'test-refresh', user: USER })
    }
    if (path.startsWith('/rest/v1/rpc/')) {
      const fn = path.split('/').pop()
      if (fn === 'init_settings') return json(SETTINGS)
      if (fn === 'my_plan') {
        return json({
          tier: 'pro',
          status: 'active',
          ends_at: '2099-01-01T00:00:00Z',
          readonly_until: '2099-03-02T00:00:00Z',
          can_write: true,
          pro_features: true,
          limits: { orders: 500, orders_scope: 'month', products: null },
          usage: { orders: 3, products: 5 },
        })
      }
      if (fn === 'my_context') return json({ is_owner: true, shop_slug: 'demo-shop', has_customer_profile: false })
      if (fn === 'is_admin') return json(false)
      if (fn === 'pending_payments') return json(PENDING)
      if (fn === 'analytics_month') return json(ANALYTICS)
      if (fn === 'bill_content_hash') return json('hash')
      if (fn === 'prep_list') {
        return json({
          orders: 2,
          products: [
            { key: 'a', name: 'कण्हेरी', quantity: 4, orders: 1, grams: 1000, ml: 0, pieces: 0, unsized: 0, variants: [{ key: 'a1', name: 'Retail', quantity: 4, orders: 1, grams: 1000, ml: 0, pieces: 0, unsized: 0 }] },
            { key: 'b', name: 'राजगिरा पीठ', quantity: 3, orders: 1, grams: 1500, ml: 0, pieces: 0, unsized: 0, variants: [{ key: 'b1', name: 'Retail', quantity: 3, orders: 1, grams: 1500, ml: 0, pieces: 0, unsized: 0 }] },
          ],
        })
      }
      return json([])
    }
    if (path === '/rest/v1/orders' && url.searchParams.get('deleted_at')?.startsWith('not.is')) {
      return json([
        { id: '00000000-0000-4000-8000-0000000000a1', order_no: 58, customer_name: 'test 2', total: 150, deleted_at: '2026-12-01T17:20:00Z' },
        { id: '00000000-0000-4000-8000-0000000000a2', order_no: 52, customer_name: 'test 2', total: 150, deleted_at: '2026-12-01T17:20:00Z' },
        { id: '00000000-0000-4000-8000-0000000000a3', order_no: 46, customer_name: 'Anushka chambavane', total: 65, deleted_at: '2026-11-20T17:20:00Z' },
      ])
    }
    if (path === '/rest/v1/plan_limits') {
      return json([
        { tier: 'trial', price_paise: 0, orders_limit: 10, orders_scope: 'total', products_limit: 5, pro_features: true, period_days: 30, storage_bytes: null, bill_keep_days: null },
        { tier: 'base', price_paise: 10000, orders_limit: 100, orders_scope: 'month', products_limit: 30, pro_features: false, period_days: 30, storage_bytes: null, bill_keep_days: null },
        { tier: 'pro', price_paise: 25000, orders_limit: 500, orders_scope: 'month', products_limit: null, pro_features: true, period_days: 30, storage_bytes: null, bill_keep_days: null },
      ])
    }
    if (path === '/rest/v1/audit_log') {
      const ent = url.searchParams.get('entity')?.replace(/^in\.\(|\)$|"/g, '').split(',') ?? []
      const eid = url.searchParams.get('entity_id')?.replace('eq.', '')
      return json(AUDIT.filter((a) => ent.includes(a.entity) && (!eid || a.entity_id === eid)))
    }
    if (path === '/rest/v1/variants') {
      const vid = url.searchParams.get('id')?.replace('eq.', '')
      const row = { id: VARIANT_ID, name: 'Retail', size_amount: 500, size_unit: 'g', deleted_at: null, products: { name: 'Modak Pith' } }
      const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      return wantsObject ? json(vid === VARIANT_ID ? row : null) : json([row])
    }
    if (path === '/rest/v1/products' && url.searchParams.get('select') === 'id, name, deleted_at') {
      const row = { id: PRODUCT_ID, name: 'Modak Pith', deleted_at: null }
      const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      return wantsObject ? json(row) : json([row])
    }
    if (path === '/rest/v1/products') return json(products(cats.length > 0))
    if (path === '/rest/v1/categories') {
      return url.search.includes('deleted_at=not.is.null') ? json([]) : json(cats)
    }
    if (path === '/rest/v1/bills') {
      const oid = url.searchParams.get('order_id')?.replace('eq.', '')
      return json(
        oid === ORDERS[0]?.id
          ? [{ id: id(500), order_id: oid, bill_no: 1, revision: 1, image_path: `${OWNER}/2026/bill.png`, total_at_generation: 800, items_hash: 'hash', generated_at: new Date().toISOString() }]
          : [],
      )
    }
    if (path.startsWith('/storage/v1/object')) {
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="540" height="700"><rect width="540" height="700" fill="#f5f0e0"/><rect x="20" y="20" width="500" height="660" rx="24" fill="#fffaf0"/><text x="50" y="80" font-size="24" font-family="sans-serif">Test Shop</text><rect x="60" y="120" width="420" height="260" rx="16" fill="#faf5e8"/><text x="150" y="260" font-size="22" font-family="sans-serif">Scan to pay | ₹800</text><text x="50" y="440" font-size="20" font-family="sans-serif">Order #15 · test data</text></svg>`
      return route.fulfill({ status: 200, headers: { ...CORS, 'content-type': 'image/svg+xml' }, body: svg })
    }
    if (path === '/rest/v1/shops') {
      const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      return wantsObject ? json(SHOP) : json([SHOP])
    }
    if (path === '/rest/v1/settings') return json([SETTINGS])
    if (path === '/rest/v1/orders') {
      const status = url.searchParams.get('status')?.replace('eq.', '')
      const oid = url.searchParams.get('id')?.replace('eq.', '')
      let rows = ORDERS
      if (status) rows = rows.filter((o) => o.status === status)
      if (oid) rows = rows.filter((o) => o.id === oid)
      const wantsObject = (req.headers()['accept'] ?? '').includes('vnd.pgrst.object')
      return wantsObject ? json(rows[0] ?? null) : json(rows)
    }
    if (req.method() === 'GET') return json([])
    return json({})
  })
}
