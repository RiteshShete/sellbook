import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { LONG_NAME, mockApi, ORDERS, signIn, TEST_CATEGORIES } from './mock'

const label = process.env.SHOT_LABEL ?? 'after'
const outDir = `docs/ui-audit/${label}`
const BASE = '/sellbook'

interface Screen {
  name: string
  path: string
  /** Only meaningful on the new build (feature does not exist before). */
  afterOnly?: boolean
  categories?: boolean
  act?: (page: Page) => Promise<void>
}

const orderId = ORDERS[0]?.id ?? ''

const SCREENS: Screen[] = [
  { name: '01-home', path: '/' },
  { name: '02-home-to-prepare', path: '/?view=prep' },
  { name: '03-orders-ready', path: '/orders?tab=ready' },
  { name: '04-products', path: '/catalog' },
  { name: '05-products-categories', path: '/catalog', categories: true, afterOnly: true },
  { name: '06-categories-manager', path: '/catalog/categories', categories: true, afterOnly: true },
  { name: '07-product-editor', path: `/catalog/${'00000000-0000-4000-8000-000000000102'}` },
  { name: '08-new-order', path: '/orders/new', categories: true },
  {
    name: '09-new-order-variant-sheet',
    path: '/orders/new',
    afterOnly: true,
    categories: true,
    act: async (page) => {
      await page.getByRole('button', { name: /उपवास भाजणी/ }).click()
    },
  },
  {
    name: '10-new-order-with-items',
    path: '/orders/new',
    afterOnly: true,
    categories: true,
    act: async (page) => {
      await page.getByRole('button', { name: /Modak Pith/ }).click()
      await page.getByRole('button', { name: /One more Modak Pith/ }).click()
      await page.getByRole('button', { name: /कण्हेरी/ }).click()
    },
  },
  { name: '11-order-detail', path: `/orders/${orderId}` },
  {
    name: '12-order-detail-more-actions',
    path: `/orders/${orderId}`,
    afterOnly: true,
    act: async (page) => {
      await page.getByText('More actions').click()
    },
  },
  { name: '13-more', path: '/more' },
  { name: '13b-get-set-up', path: '/more/start', afterOnly: true },
  { name: '13c-help', path: '/more/help', afterOnly: true },
  { name: '14-bill-receipt', path: `/orders/${orderId}`, afterOnly: true },
  { name: '15-activity-all', path: '/activity', afterOnly: true },
  { name: '16-activity-orders', path: '/activity?tab=order', afterOnly: true },
  { name: '17-activity-order-log', path: `/activity/order/${orderId}`, afterOnly: true },
  { name: '18-activity-products', path: '/activity?tab=product', afterOnly: true },
  { name: '19-money-pending', path: '/analytics', afterOnly: true },
  { name: '20-money-reports', path: '/analytics?view=reports', afterOnly: true },
  { name: '22-orders', path: '/orders', afterOnly: true },
  { name: '23-shop-online', path: '/catalog?view=shop', afterOnly: true },
  { name: '24-plan', path: '/plan', afterOnly: true },
  { name: '25-trash', path: '/trash', afterOnly: true },
  { name: '26-account', path: '/account', afterOnly: true },
  { name: '27-privacy', path: '/privacy', afterOnly: true },
  {
    name: '21-account-menu',
    path: '/',
    afterOnly: true,
    act: async (page) => {
      await page.getByRole('button', { name: 'Account menu' }).click()
      await expect(page.getByRole('dialog', { name: 'Account' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Sign out' })).toBeVisible()
    },
  },
]

test.describe(`screens (${label})`, () => {
  const axeReport: Record<string, unknown> = {}
  const overflow: Record<string, string> = {}

  test.afterAll(() => {
    mkdirSync(outDir, { recursive: true })
    writeFileSync(`${outDir}/axe.json`, JSON.stringify(axeReport, null, 2))
    writeFileSync(`${outDir}/overflow.json`, JSON.stringify(overflow, null, 2))
  })

  for (const s of SCREENS) {
    test(s.name, async ({ page }) => {
      test.skip(s.afterOnly === true && label !== 'after', 'new in this round')
      await signIn(page)
      await mockApi(page, { categories: s.categories ? TEST_CATEGORIES : [] })
      await page.goto(`${BASE}${s.path}`)
      await page.waitForSelector('h1')
      await page.waitForLoadState('networkidle')
      if (s.act) await s.act(page)
      await page.waitForTimeout(300)
      mkdirSync(outDir, { recursive: true })
      await page.screenshot({ path: `${outDir}/${s.name}.png`, fullPage: true })

      // No sideways scrolling at 360 px, nor at 200 % text size.
      const wide = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
      const at100 = await wide()
      await page.evaluate(() => (document.documentElement.style.fontSize = '32px'))
      const at200 = await wide()
      await page.evaluate(() => (document.documentElement.style.fontSize = ''))
      overflow[s.name] = `360px: ${at100 > 0 ? `+${at100}px` : 'ok'}; 200% text: ${at200 > 0 ? `+${at200}px` : 'ok'}`

      if (label === 'after') {
        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze()
        axeReport[s.name] = results.violations.map((v) => ({
          id: v.id,
          impact: v.impact,
          help: v.help,
          nodes: v.nodes.length,
          sample: v.nodes[0]?.html.slice(0, 160),
        }))
        expect(at100, `${s.name} scrolls sideways at 360px`).toBeLessThanOrEqual(0)
      }
    })
  }

  test('order detail uses the customer name as its one h1', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/orders/${orderId}`)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(LONG_NAME)
    await expect(page.getByText('Order Summary')).toBeVisible()
  })

  test('the old /pending address opens the Money screen on Pending', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/pending`)
    await expect(page.getByRole('heading', { level: 1, name: 'Money' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Pending' })).toBeChecked()
    expect(new URL(page.url()).pathname).toBe(`${BASE}/analytics`)
  })

  test('the shop look form: a starter changes the preview, faint colours block saving', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/catalog?view=shop`)
    const preview = page.locator('.shop-theme[inert]')
    await expect(preview).toHaveAttribute('data-shop-mode', 'light')
    await page.getByRole('button', { name: 'Midnight' }).click()
    await expect(preview).toHaveAttribute('data-shop-mode', 'dark')
    await expect(page.getByRole('button', { name: 'Save look' })).toBeEnabled()
    await page.getByText('Set your own colours and fonts').click() // the colour fields sit in a closed <details>
    await page.getByLabel('Text', { exact: true }).fill('#101418')
    await expect(page.getByRole('alert').filter({ hasText: 'too faint' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Save look' })).toBeDisabled()

    // saving refreshes the shop; the forms must come back once each (two siblings once shared a key and were drawn twice)
    await page.getByRole('button', { name: 'Cream' }).click()
    await page.getByRole('button', { name: 'Berry' }).click()
    await page.getByRole('button', { name: 'Save look' }).click()
    await expect(page.getByText('Look saved').first()).toBeVisible()
    await expect(page.getByLabel('WhatsApp number customers can message')).toHaveCount(1)
    await expect(page.getByRole('heading', { name: 'Colours and fonts' })).toHaveCount(1)
  })

  test('onboarding: Today card, the Get set up page and the language choice', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/`)
    const card = page.getByRole('region', { name: 'Finish setting up' })
    await expect(card).toBeVisible()
    await card.getByRole('link', { name: 'Continue' }).click()
    await expect(page.getByRole('heading', { level: 1, name: 'Get set up' })).toBeVisible()
    await expect(page.getByRole('progressbar')).toBeVisible()
    await page.getByLabel('Language').selectOption('mr')
    await expect(page.getByRole('heading', { level: 1, name: 'सुरुवात करा' })).toBeVisible()
    await page.getByLabel('भाषा').selectOption('en')
    await page.goto(`${BASE}/more/help`)
    await expect(page.getByRole('heading', { level: 1, name: 'Help' })).toBeVisible()
    await page.getByText('How do I add a product?').click()
    await expect(page.getByText(/Turn "Show online" on/)).toBeVisible()

    // hiding the card is remembered on this phone
    await page.goto(`${BASE}/`)
    await page.getByRole('region', { name: 'Finish setting up' }).getByRole('button', { name: 'Hide' }).click()
    await expect(page.getByRole('region', { name: 'Finish setting up' })).toHaveCount(0)
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Today' })).toBeVisible()
    await expect(page.getByRole('region', { name: 'Finish setting up' })).toHaveCount(0)
  })

  test('the old /more/shop address opens Shop on the Online shop view', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/more/shop`)
    await expect(page.getByRole('heading', { level: 1, name: 'Shop' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Online shop' })).toBeChecked()
    await expect(page.getByRole('heading', { name: 'Set up your shop' })).toBeVisible()
  })

  test('the old /delivery address opens Orders on the Ready filter', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/delivery`)
    await expect(page.getByRole('heading', { level: 1, name: 'Orders' })).toBeVisible()
    await expect(page.getByRole('radio', { name: 'Ready' })).toBeChecked()
    expect(new URL(page.url()).search).toBe('?tab=ready')
  })

  test('the bottom bar has Today, Orders, New order, Money and Shop; New order opens the order form', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page, { categories: TEST_CATEGORIES })
    await page.goto(`${BASE}/`)
    const bar = page.getByRole('navigation', { name: 'Main' })
    for (const name of ['Today', 'Orders', 'New order', 'Money', 'Shop']) {
      await expect(bar.getByRole('link', { name: new RegExp(name) })).toBeVisible()
    }
    await bar.getByRole('link', { name: 'New order' }).click()
    await expect(page).toHaveURL(/\/orders\/new$/)
  })

  test('a deep link and a refresh both work under the base path', async ({ page }) => {
    test.skip(label !== 'after')
    await signIn(page)
    await mockApi(page)
    await page.goto(`${BASE}/catalog`)
    await expect(page.getByRole('heading', { level: 1, name: 'Shop' })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('heading', { level: 1, name: 'Shop' })).toBeVisible()
    await page.goto(`${BASE}/more`)
    await expect(page.getByText(/Version /)).toBeVisible()
  })
})
