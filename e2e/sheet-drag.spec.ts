import { test, expect } from '@playwright/test'
import { mockApi, signIn } from './mock'

async function open(page: import('@playwright/test').Page) {
  await signIn(page)
  await mockApi(page)
  await page.goto('/sellbook/')
  await page.getByRole('button', { name: 'Account menu' }).click()
  const dlg = page.getByRole('dialog', { name: 'Account' })
  await expect(dlg).toBeVisible()
  await page.waitForTimeout(2500)
  expect((await dlg.boundingBox())!.y).toBeLessThan(100) // entry animation done and GSAP chunk fetched (it loads 1.5 s after the app opens)
  return dlg
}
async function drag(page: import('@playwright/test').Page, dy: number, steps = 12, pause = 0) {
  const dlg = page.getByRole('dialog', { name: 'Account' })
  const box = await dlg.boundingBox()
  if (!box) throw new Error('no box')
  const x = box.x + box.width / 2,
    y = box.y + 14 // the grabber strip
  await page.mouse.move(x, y)
  await page.mouse.down()
  for (let i = 1; i <= steps; i++) {
    await page.mouse.move(x, y + (dy * i) / steps, { steps: 1 })
    if (pause) await page.waitForTimeout(pause)
  }
  await page.mouse.up()
}

test('a long drag on the grabber closes the sheet', async ({ page }) => {
  const dlg = await open(page)
  await drag(page, 400)
  await expect(dlg).toBeHidden({ timeout: 3000 })
})

test('a short drag springs back and keeps it open', async ({ page }) => {
  const dlg = await open(page)
  const before = (await dlg.boundingBox())!.y
  await drag(page, Math.round((await dlg.boundingBox())!.height * 0.1), 8, 40)
  await page.waitForTimeout(900)
  await expect(dlg).toBeVisible()
  const after = (await dlg.boundingBox())!.y
  expect(Math.abs(after - before)).toBeLessThan(2)
})

test('scrolling the sheet body does not close it', async ({ page }) => {
  const dlg = await open(page)
  const box = (await dlg.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + box.height - 60)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height + 300, { steps: 10 })
  await page.mouse.up()
  await page.waitForTimeout(600)
  await expect(dlg).toBeVisible()
})
