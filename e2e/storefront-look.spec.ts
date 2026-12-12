import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { mkdirSync } from 'node:fs'
import { EXAMPLE_SHOP } from '../src/features/storefront/contract.fixtures'
import { THEME_PRESETS } from '../src/lib/shopThemePresets'

/**
 * A shop's own look on the real storefront (mocked server, build with VITE_STOREFRONT_ENABLED=true): the standard look
 * and each of the six starters, as phone screenshots plus an accessibility check, on the product list and a product page.
 */
const label = process.env.SHOT_LABEL ?? 'after'
const outDir = `docs/ui-audit/${label}`
const BASE = '/sellbook'
const PRODUCT = '66666666-6666-4666-8666-666666666661'

const variant = {
  id: '11111111-1111-4111-8111-111111111111',
  name: '500 g',
  size_amount: null,
  size_unit: null,
  price: '150.00',
  effective_price: '120.00',
  offer_price: '120.00',
  offer_label: 'Diwali offer',
  offer_ends_at: '2099-01-01T00:00:00Z',
}
const product = (id: string, name: string, extra: Record<string, unknown> = {}) => ({
  id,
  category_id: null,
  name,
  description: 'Crisp spiral snack, fried fresh in small batches.',
  ingredients: 'Rice flour, gram flour, sesame, salt, oil',
  nutrition: { energy_kcal: 520, protein_g: 9, carbs_g: 58, fat_g: 28 },
  allergens: ['sesame'],
  veg_type: 'veg',
  shelf_life: '30 days',
  is_available: true,
  image_paths: [],
  variants: [variant],
  ...extra,
})
const CATALOG = {
  categories: [],
  products: [
    product(PRODUCT, 'Chakli (चकली)'),
    product('66666666-6666-4666-8666-666666666662', 'Besan Ladoo', {
      variants: [
        {
          ...variant,
          id: '22222222-2222-4222-8222-222222222222',
          price: '100.00',
          effective_price: '100.00',
          offer_price: null,
          offer_label: null,
          offer_ends_at: null,
        },
      ],
    }),
    product('66666666-6666-4666-8666-666666666663', 'Shankarpali', { is_available: false }),
  ],
}

const LOOKS = [{ id: 'standard', name: 'Standard', theme: undefined }, ...THEME_PRESETS]

for (const look of LOOKS) {
  test(`shop look: ${look.name}`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await page.route('**/rest/v1/rpc/storefront_shop', (route) =>
      route.fulfill({
        json: {
          ...EXAMPLE_SHOP,
          name: 'Sellora Demo Store',
          ...(look.theme ? { theme: look.theme } : {}),
        },
      }),
    )
    await page.route('**/rest/v1/rpc/storefront_catalog', (route) =>
      route.fulfill({ json: CATALOG }),
    )
    // two rolling banners (one opens a product) so the accessibility check covers the carousel too
    await page.route('**/rest/v1/rpc/storefront_banners', (route) =>
      route.fulfill({
        json: [
          { id: '77777777-7777-4777-8777-777777777771', image_path: 'o/banners/1.webp', product_id: PRODUCT, product_name: 'Chakli' },
          { id: '77777777-7777-4777-8777-777777777772', image_path: 'o/banners/2.webp', product_id: null, product_name: null },
        ],
      }),
    )
    await page.route('**/storage/v1/object/public/catalog/**', (route) =>
      route.fulfill({
        contentType: 'image/png',
        body: Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64'),
      }),
    )
    mkdirSync(outDir, { recursive: true })

    for (const [name, path, ready] of [
      ['list', '/demo-shop/products', 'Besan Ladoo'],
      ['product', `/demo-shop/products/${PRODUCT}`, 'Add to cart'],
    ] as const) {
      await page.goto(`${BASE}${path}`)
      await expect(page.getByText(ready).first()).toBeVisible()
      // the chosen fonts are fetched after the first paint, and the cards fade in: wait for both before looking
      await page.waitForLoadState('networkidle')
      await page.evaluate(() => document.fonts.ready)
      await page.waitForTimeout(800)
      if (name === 'list') await expect(page.getByRole('region', { name: 'Highlights' })).toBeVisible()
      await page.screenshot({ path: `${outDir}/look-${look.id}-${name}.png`, fullPage: true })

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
        .analyze()
      const bad = results.violations.filter(
        (v) => v.impact === 'serious' || v.impact === 'critical',
      )
      expect(
        bad.map(
          (v) =>
            `${v.id}: ${v.nodes[0]?.target.join(' ')} | ${v.nodes[0]?.failureSummary?.split('\n')[1] ?? ''}`,
        ),
        `${look.name} ${name}`,
      ).toEqual([])
    }

    if (look.theme) {
      // the wrapper carries the mode, and the page really uses the shop's background
      await expect(page.locator('.shop-theme')).toHaveAttribute('data-shop-mode', look.theme.mode)
    } else {
      await expect(page.locator('.shop-theme')).toHaveCount(0)
    }
  })
}
