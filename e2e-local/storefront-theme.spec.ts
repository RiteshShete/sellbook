import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { newShopOwner, sql } from './helpers'

/**
 * Shop look, on the local stack: an owner picks a starter on Shop > Online shop and saves it; the public shop page then
 * wears it (mode, page background, fonts) and stays accessible; going back to the standard look removes it.
 */
test('an owner picks a look and the public shop page wears it', async ({ page }) => {
  test.setTimeout(120_000)
  const { slug, ownerId } = await newShopOwner(page, `t${Date.now().toString(36)}`)

  await page.goto('/catalog?view=shop')
  await page.getByRole('button', { name: 'Midnight' }).click()
  await page.getByRole('button', { name: 'Save look' }).click()
  await expect(page.getByText('Look saved').first()).toBeVisible()
  expect(sql(`select theme ->> 'mode' from public.shops where owner_id = '${ownerId}'`)).toBe('dark')

  // publish through the database (the publish checklist has its own spec), then look at the public page
  sql(`update public.shops set is_published = true where owner_id = '${ownerId}'`)
  const visitor = await page.context().newPage()
  await visitor.emulateMedia({ reducedMotion: 'reduce' })
  await visitor.goto(`/${slug}/products`)
  await expect(visitor.locator('.shop-theme')).toHaveAttribute('data-shop-mode', 'dark')
  await expect(visitor.locator('body')).toHaveCSS('background-color', 'rgb(16, 20, 24)') // Midnight's page background
  // the page fades in and the chosen fonts arrive after the first paint: let both finish before the accessibility scan
  await visitor.waitForLoadState('networkidle')
  await visitor.waitForTimeout(800)
  const results = await new AxeBuilder({ page: visitor })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const bad = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
  expect(bad.map((v) => `${v.id}: ${v.nodes[0]?.target.join(' ')}`)).toEqual([])

  // back to the standard look
  await page.goto('/catalog?view=shop')
  await page.getByRole('button', { name: 'Go back to the standard look' }).click()
  await expect(page.getByText('Back to the standard look').first()).toBeVisible()
  expect(sql(`select theme is null from public.shops where owner_id = '${ownerId}'`)).toBe('t')
  await visitor.reload()
  await expect(visitor.locator('.shop-theme')).toHaveCount(0)
})
