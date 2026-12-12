import { randomUUID } from 'node:crypto'
import { expect, test } from '@playwright/test'
import { newShopOwner, sql } from './helpers'

/**
 * Delivery charge by district, phone-sized, on the local stack: the owner picks Pune and sets a charge, a customer sees the
 * charge follow their pincode at checkout, the owner switches to "only my areas", and an outside pincode is refused.
 */
const stamp = Date.now().toString(36)
const [P_LADOO, V_BOX] = [randomUUID(), randomUUID()]
const customer = {
  name: 'Asha Patil',
  phone: `9${Math.floor(100000000 + Math.random() * 899999999)}`,
  password: 'Cust-pass-1',
}

test('the delivery charge follows the pincode', async ({ page: owner, browser, baseURL }) => {
  test.setTimeout(240_000)
  owner.on('response', (r) => {
    if (r.status() >= 400)
      console.log('HTTP', r.status(), r.request().method(), r.url().replace(/\?.*/, ''))
  })
  const { slug, ownerId } = await newShopOwner(owner, stamp)
  sql(`update public.shops set is_published = true, whatsapp = '919876543210', delivery_fee = 40, free_delivery_above = 500,
       min_order = 0, lead_time_hours = 0, delivery_mode = 'both' where owner_id = '${ownerId}'`)
  sql(
    `insert into public.products (id, owner_id, name) values ('${P_LADOO}', '${ownerId}', 'Ladoo')`,
  )
  sql(
    `insert into public.variants (id, owner_id, product_id, name, price, sort_order) values ('${V_BOX}', '${ownerId}', '${P_LADOO}', 'Box', 100, 0)`,
  )

  // ---- the owner adds Pune: Rs 30, free from Rs 300
  await owner.goto('/catalog?view=prices')
  await owner.getByLabel('Add an area (district)').fill('pune')
  await owner.getByRole('button', { name: /^Pune Maharashtra$/ }).click()
  await owner.getByLabel('Charge (₹)', { exact: true }).fill('30')
  await owner.getByLabel('Free from (₹)', { exact: true }).fill('300')
  await owner.getByRole('button', { name: 'Save areas' }).click()
  await expect(owner.getByText('Delivery areas saved').first()).toBeVisible()
  expect(
    sql(
      `select fee::text || '/' || free_above::text from public.delivery_areas where owner_id = '${ownerId}'`,
    ),
  ).toBe('30.00/300.00')

  // ---- a customer fills the cart and reaches checkout
  const ctx = await browser.newContext({
    baseURL,
    viewport: { width: 360, height: 800 },
    isMobile: true,
    hasTouch: true,
  })
  const page = await ctx.newPage()
  // This step failed now and then on CI with the page staying on /signup; keep the reason if it happens again.
  page.on('response', (r) => {
    if (r.status() >= 400)
      console.log('CUSTOMER HTTP', r.status(), r.request().method(), r.url().replace(/\?.*/, ''))
  })
  await page.goto(`/${slug}/products`)
  await page.getByRole('link', { name: /Ladoo/ }).click()
  await page.getByRole('button', { name: 'Add to cart' }).click()
  await page.goto(`/${slug}/cart`)
  await page.getByRole('button', { name: 'Continue to checkout' }).click()
  await page.getByRole('link', { name: 'New here? Create an account' }).click()
  await page.getByLabel('Your name', { exact: true }).fill(customer.name)
  await page.getByLabel('Mobile number', { exact: true }).fill(customer.phone)
  await page.getByLabel('Password (at least 8 characters)').fill(customer.password)
  for (const box of await page.getByRole('checkbox').all()) await box.check() // terms and privacy are two boxes
  await page.getByRole('button', { name: 'Create account' }).click()
  await expect(
    page,
    `still on ${page.url()}; messages: ${await page.getByRole('alert').allInnerTexts()}`,
  ).toHaveURL(
    new RegExp(`/${slug}/checkout$`),
    { timeout: 15_000 }, // sign-up hashes the password and writes the profile: slower than the 5 s default on a busy runner
  )
  await page.getByLabel('Flat, house no, building').fill('12 Market Road')
  await page.getByLabel('City').fill('Pune')

  // ---- the charge follows the pincode
  const delivery = page
    .locator('dt', { hasText: /^Delivery$/ })
    .locator('xpath=following-sibling::dd[1]')
  // the cost is on the payment step: fill the pincode, continue, read it, go back
  const check = async (pin: string) => {
    await page.getByLabel('Pincode').fill(pin)
    await page.getByRole('button', { name: 'Continue to payment' }).click()
  }
  const back = () => page.getByRole('button', { name: 'Back to the shop' }).click()
  await check('411038') // Pune: its own charge
  await expect(delivery).toHaveText('₹30')
  await back()
  await check('110001') // Delhi: not listed, the flat charge
  await expect(delivery).toHaveText('₹40')
  await back()

  // ---- the owner switches to "only my areas"
  await owner.getByText('Also deliver to every other area').click()
  await owner.getByRole('button', { name: 'Save areas' }).click()
  await expect(owner.getByText('Delivery areas saved').first()).toBeVisible()
  expect(
    sql(`select deliver_elsewhere::text from public.shops where owner_id = '${ownerId}'`),
  ).toBe('false')

  // ---- an outside pincode is refused, a listed one still orders (Rs 100 + Rs 30)
  await page.getByLabel('Pincode').fill('560001') // Bengaluru
  await expect(page.getByText(/doesn't deliver to that pincode/)).toBeVisible()
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await expect(page.getByRole('button', { name: 'Place Order' })).toBeDisabled()
  await back()
  await check('411038')
  await expect(delivery).toHaveText('₹30')
  await page.getByRole('button', { name: 'Place Order' }).click()
  await expect(page).toHaveURL(new RegExp(`/${slug}/orders/[0-9a-f-]{36}/placed$`))
  expect(
    sql(
      `select total::text || '/' || delivery_fee::text from public.orders where owner_id = '${ownerId}'`,
    ),
  ).toBe('130.00/30.00')
})
