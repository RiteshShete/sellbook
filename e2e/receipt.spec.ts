import { test } from '@playwright/test'
import { mockApi, ORDERS, signIn } from './mock'
test('receipt animation frames', async ({ page }) => {
  await signIn(page)
  await mockApi(page)
  await page.goto(`/sellbook/orders/${ORDERS[0]?.id}`)
  await page.getByRole("img", { name: /^Bill INV/ }).waitFor()
  await page.evaluate(() => window.scrollBy(0, 40))
  await page.reload()
  // The picture is created again while the receipt prints, so scrolling to a held element would fail; wait for it instead.
  await page.getByRole('img', { name: /^Bill INV/ }).waitFor()
  for (const [name, ms] of [['mid', 450], ['end', 1900]] as const) {
    await page.waitForTimeout(ms)
    await page.screenshot({ path: `docs/ui-audit/after/14-bill-receipt-${name}.png`, fullPage: true })
  }
})
