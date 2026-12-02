// Load and integrity test for the shop's hot paths, run against the LOCAL stack only (CI starts one; see
// .github/workflows/security-load.yml). It never touches a hosted project: it refuses any URL that is not this machine.
//
// What it measures: the public shop page (anonymous reads), customers placing orders (the write path with its plan-limit
// triggers), an owner reading their order list, and a mix of all three, each at rising numbers of simultaneous users.
// What it checks: no order is lost or duplicated, and sixty identical requests make exactly one order.
//
// Numbers from a CI runner are a RELATIVE guide (a free Supabase project has a smaller, shared database): use them to find
// bottlenecks and regressions, not to promise a capacity.
//
//   LOAD_URL=http://127.0.0.1:54321 LOAD_ANON_KEY=... LOAD_JWT_SECRET=... node scripts/load-test.mjs
import { execFileSync } from 'node:child_process'
import { appendFileSync } from 'node:fs'
import { createHmac, randomUUID } from 'node:crypto'

const { LOAD_URL, LOAD_ANON_KEY, LOAD_JWT_SECRET } = process.env
if (!LOAD_URL || !LOAD_ANON_KEY || !LOAD_JWT_SECRET || !/^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(LOAD_URL)) {
  console.error('Set LOAD_URL (the LOCAL stack), LOAD_ANON_KEY and LOAD_JWT_SECRET. Nothing was run.')
  process.exit(2)
}
const SHOPS = Number(process.env.LOAD_SHOPS ?? 8)
const CUSTOMERS = Number(process.env.LOAD_CUSTOMERS ?? 3000)
const PRODUCTS = 12
const SECS = Number(process.env.LOAD_SECONDS ?? 10)

const psql = (sql) =>
  execFileSync('docker', ['exec', '-i', 'supabase_db_sellbook', 'psql', '-U', 'postgres', '-At', '-F', '|'], { input: sql, encoding: 'utf8' }).trim()
const b64 = (o) => Buffer.from(typeof o === 'string' ? o : JSON.stringify(o)).toString('base64url')
const mint = (sub) => {
  const head = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 7200 })}`
  return `${head}.${createHmac('sha256', LOAD_JWT_SECRET).update(head).digest('base64url')}`
}
const call = (path, { token = LOAD_ANON_KEY, body, method = body ? 'POST' : 'GET' } = {}) =>
  fetch(LOAD_URL + path, {
    method,
    headers: { apikey: LOAD_ANON_KEY, authorization: `Bearer ${token}`, 'content-type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
  })
const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10)
const pick = (a) => a[Math.floor(Math.random() * a.length)]

// ---- set-up: shops with products, and customers, created straight in the local database -----------------------------------------
console.log(`Setting up ${SHOPS} shops (${PRODUCTS} products each) and ${CUSTOMERS} customers...`)
psql(`update public.plan_limits set orders_limit = null where tier = 'pro';`) // local only: the test places thousands of orders
const shops = []
for (let i = 0; i < SHOPS; i++) {
  const id = randomUUID()
  const slug = `load-${i}-${randomUUID().slice(0, 4)}`
  const invite = randomUUID().replace(/-/g, '').slice(0, 10)
  psql(`insert into auth.users (id, email) values ('${id}', 'owner${i}-${id.slice(0, 6)}@example.test');
        update public.subscriptions set tier = 'pro', ends_at = '2099-01-01' where owner_id = '${id}';
        insert into public.shop_invites (code, created_by) values ('${invite}', '${id}');`)
  const token = mint(id)
  const r = await call('/rest/v1/rpc/create_shop', { token, body: { p_invite: invite, p_slug: slug, p_name: `Load shop ${i}` } })
  if (!r.ok) throw new Error(`create_shop failed: ${r.status} ${await r.text()}`)
  const variants = []
  let sql = `update public.shops set is_published = true, whatsapp = '919876543210', lead_time_hours = 0, delivery_mode = 'both' where owner_id = '${id}';`
  for (let p = 0; p < PRODUCTS; p++) {
    const [prod, variant] = [randomUUID(), randomUUID()]
    variants.push(variant)
    sql += `insert into public.products (id, owner_id, name) values ('${prod}', '${id}', 'Item ${p}');
            insert into public.variants (id, owner_id, product_id, name, price) values ('${variant}', '${id}', '${prod}', 'Std', ${50 + p * 10});`
  }
  psql(sql)
  shops.push({ id, slug, token, variants })
}
const custIds = psql(`insert into auth.users (id, email) select gen_random_uuid(), 'load' || g || '-' || substr(md5(random()::text), 1, 6) || '@example.test' from generate_series(1, ${CUSTOMERS}) g returning id;`)
  .split('\n')
  .filter((l) => /^[0-9a-f-]{36}$/.test(l))
psql(`insert into public.customer_profiles (user_id, name, phone)
      select u, 'Customer ' || n, '9' || lpad(n::text, 9, '0') from unnest(array[${custIds.map((c) => `'${c}'::uuid`).join(',')}]) with ordinality as t(u, n);`)
const all = custIds.map((id) => ({ id, token: mint(id) }))
const burstCustomer = all.pop() // kept apart so the duplicate-request test starts from a clean customer
const writePool1 = all.splice(0, 1000) // each used once: no per-customer order cap is reached
const writePool2 = all.splice(0, 1500)
const customers = all // what is left is shared by the mixed phase (it WILL reach the caps, which is expected)
const baselineOrders = Number(psql(`select count(*) from public.orders;`)) // the seed data already holds a few

// ---- the three kinds of request ------------------------------------------------------------------------------------------------
let ordersPlaced = 0
const orderBody = (shop, key = randomUUID()) => ({
  slug: shop.slug,
  items: Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => ({ variant_id: pick(shop.variants), qty: 1 + Math.floor(Math.random() * 3) })),
  fulfilment: 'pickup', payment_method: 'cod', requested_for: today, idempotency_key: key,
})
const browse = async () => call('/rest/v1/rpc/storefront_catalog', { body: { p_slug: pick(shops).slug } })
const orderWith = (pool) => async (_i, k) => {
  const r = await call('/rest/v1/rpc/place_order', { token: pool[k % pool.length].token, body: { p: orderBody(pick(shops)) } })
  if (r.ok) ordersPlaced++
  return r
}
const order = orderWith(customers)
const ownerList = async (i) =>
  call('/rest/v1/orders?select=id,order_no,status,total,customer_name,created_at&order=created_at.desc&limit=50', { token: shops[i % shops.length].token })
const mixed = async (i, k) => {
  const x = Math.random()
  return x < 0.7 ? browse() : x < 0.9 ? order(i, k) : ownerList(i)
}

// ---- the runner ---------------------------------------------------------------------------------------------------------------
const results = []
const pct = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))] : NaN)
async function phase(name, users, secs, fn, total = Infinity) {
  let started = 0
  const t0 = Date.now()
  const lat = []
  const codes = new Map()
  const samples = new Set()
  let rejected = 0 // the app's own rules saying no (SB42x): the guard working, not a failure
  const end = Date.now() + secs * 1000
  await Promise.all(
    Array.from({ length: users }, (_, i) =>
      (async () => {
        while (Date.now() < end && started < total) {
          const k = started++
          const t = performance.now()
          try {
            const r = await fn(i, k)
            const text = await r.text()
            lat.push(performance.now() - t)
            codes.set(r.status, (codes.get(r.status) ?? 0) + 1)
            if (!r.ok && /"code":"SB42\d"/.test(text)) rejected++
            else if (!r.ok && samples.size < 3) samples.add(`${r.status} ${text.slice(0, 110)}`)
          } catch (e) {
            codes.set('network', (codes.get('network') ?? 0) + 1)
            if (samples.size < 3) samples.add(`network: ${e.cause?.code ?? e.message}`)
          }
        }
      })(),
    ),
  )
  const done = [...codes.values()].reduce((a, b) => a + b, 0)
  const bad = [...codes].filter(([c]) => c === 'network' || c >= 400).reduce((a, [, n]) => a + n, 0) - rejected
  const sorted = lat.sort((a, b) => a - b)
  const conns = psql(`select count(*) from pg_stat_activity where datname = 'postgres';`)
  const row = { name, users, rps: Math.round(done / ((Date.now() - t0) / 1000)), p50: Math.round(pct(sorted, 0.5)), p95: Math.round(pct(sorted, 0.95)), p99: Math.round(pct(sorted, 0.99)), errPct: done ? (100 * bad) / done : 0, rejPct: done ? (100 * rejected) / done : 0, n: done, conns, samples: [...samples] }
  results.push(row)
  console.log(`  ${name.padEnd(20)} ${String(users).padStart(4)} users | ${String(row.rps).padStart(5)} req/s | p50 ${String(row.p50).padStart(5)} ms  p95 ${String(row.p95).padStart(5)} ms  p99 ${String(row.p99).padStart(5)} ms | errors ${row.errPct.toFixed(1)}% | refused by the shop's rules ${row.rejPct.toFixed(0)}% | db connections ${conns}`)
  for (const s of row.samples) console.log(`      e.g. ${s}`)
}

console.log(`\nLoad phases (${SECS} s each):`)
for (const u of [20, 100, 300]) await phase('shop page (anon)', u, SECS, browse)
// Writes, fairly: every customer places exactly one order, so the per-customer limits are never the reason for a "no".
await phase('write: 1 order each', 50, 120, orderWith(writePool1), writePool1.length)
await phase('write: 1 order each', 150, 120, orderWith(writePool2), writePool2.length)
for (const u of [10, 40]) await phase('owner order list', u, SECS, ownerList)
await phase('mixed 70/20/10', 150, SECS + 5, mixed)

// ---- integrity -----------------------------------------------------------------------------------------------------------------
console.log('\nIntegrity:')
const failures = []
const check = (name, ok, detail = '') => {
  console.log(`  ${ok ? 'PASS' : 'FAIL'}  ${name}${ok || !detail ? '' : `  -  ${detail}`}`)
  if (!ok) failures.push(name)
}
const key = randomUUID()
const burstShop = shops[0]
const burst = await Promise.all(Array.from({ length: 60 }, () => call('/rest/v1/rpc/place_order', { token: burstCustomer.token, body: { p: orderBody(burstShop, key) } })))
const burstBodies = await Promise.all(burst.map(async (r) => (r.ok ? (await r.json()).order_id : null)))
const distinct = new Set(burstBodies.filter(Boolean))
if (distinct.size >= 1) ordersPlaced += 1 // all the successful replies are the same order
check('60 identical requests (same idempotency key) make exactly one order', distinct.size === 1, `${distinct.size} distinct orders, ${burstBodies.filter(Boolean).length} successful replies`)
const inDb = Number(psql(`select count(*) from public.orders;`)) - baselineOrders
check('every order the shop confirmed is in the database, and none is extra', inDb === ordersPlaced, `confirmed ${ordersPlaced}, new in database ${inDb}`)
check('no duplicate idempotency keys', psql(`select count(*) from (select 1 from public.orders where idempotency_key is not null group by customer_user_id, idempotency_key having count(*) > 1) d;`) === '0')
check('no order has a negative or empty total', psql(`select count(*) from public.orders where total is null or total <= 0;`) === '0')
check('every order has items', psql(`select count(*) from public.orders o where not exists (select 1 from public.order_items i where i.order_id = o.id);`) === '0')

// ---- verdicts and the slowest queries -------------------------------------------------------------------------------------------
console.log('\nVerdicts (a runner is not a free-plan database: treat WARN as "look at this", not as a promise):')
const target = { 'shop page (anon)': [100, 800], 'write: 1 order each': [50, 1500], 'owner order list': [40, 1000], 'mixed 70/20/10': [150, 1500] }
const verdicts = []
for (const r of results) {
  const t = target[r.name]
  if (!t || r.users !== t[0]) continue
  const ok = r.errPct < 1 && r.p95 <= t[1]
  verdicts.push({ ...r, ok, limit: t[1] })
  console.log(`  ${ok ? 'OK  ' : 'WARN'}  ${r.name} at ${r.users} users: p95 ${r.p95} ms (target <= ${t[1]}), errors ${r.errPct.toFixed(1)}%`)
}
let slow = ''
try {
  slow = psql(`select calls, round(total_exec_time)::int, round(mean_exec_time::numeric, 2), left(regexp_replace(query, '\\s+', ' ', 'g'), 90) from pg_stat_statements where query not ilike '%pg_stat%' and query not ilike '%pg_catalog%' order by total_exec_time desc limit 8;`)
  console.log('\nSlowest statements by total time (calls | total ms | mean ms | query):\n' + slow.split('\n').map((l) => '  ' + l).join('\n'))
} catch {
  console.log('\n(pg_stat_statements is not available here)')
}

if (process.env.GITHUB_STEP_SUMMARY) {
  const rows = results.map((r) => `| ${r.name} | ${r.users} | ${r.rps} | ${r.p50} | ${r.p95} | ${r.p99} | ${r.errPct.toFixed(1)}% | ${r.rejPct.toFixed(0)}% | ${r.conns} |`).join('\n')
  appendFileSync(
    process.env.GITHUB_STEP_SUMMARY,
    `## Load test (local stack on a CI runner)\n\n| Phase | Users | req/s | p50 ms | p95 ms | p99 ms | Errors | Refused by rules | DB conns |\n|---|---|---|---|---|---|---|---|---|\n${rows}\n\n${failures.length ? '**Integrity failures:** ' + failures.join('; ') : 'Integrity checks passed.'}\n\n${verdicts.map((v) => `- ${v.ok ? 'OK' : 'WARN'}: ${v.name} at ${v.users} users, p95 ${v.p95} ms (target ${v.limit})`).join('\n')}\n\n<details><summary>Slowest statements</summary>\n\n\`\`\`\n${slow}\n\`\`\`\n</details>\n`,
  )
}

// Integrity problems fail the job. Slow numbers only warn, but a high error rate on the lightest rung of any phase fails too.
const broken = results.filter((r) => ([20, 10].includes(r.users) || r.name.startsWith('write')) && r.errPct >= 1)
if (broken.length) failures.push(...broken.map((r) => `${r.name} errors ${r.errPct.toFixed(1)}% at ${r.users} users`))
process.exit(failures.length ? 1 : 0)
