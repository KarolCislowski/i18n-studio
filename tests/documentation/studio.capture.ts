import { test, expect, type Page, type Locator } from '@playwright/test'

async function open(page: Page, name: string) {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'))
  await page.goto('/')
  await page.getByRole('button', { name, exact: true }).click()
  return page.frameLocator('iframe[title="Application preview"]')
}
async function capture(page: Page, name: string, crop?: Locator) {
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.mouse.move(0, 0)
  for (const frame of page.frames()) {
    await frame.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
  }
  const path = name.split('/')
  if (crop) await expect(crop).toHaveScreenshot(path)
  else await expect(page).toHaveScreenshot(path)
}
test('coffee shop overview', async ({ page }) => {
  const shop = await open(page, 'Coffee shop')
  await expect(shop.getByRole('article')).toHaveCount(6)
  await expect(
    page.getByRole('button', { name: 'views.shop.notes.sol', exact: true }),
  ).toBeVisible()
  await capture(page, 'workspace/overview.png')
})
test('source key for the product button', async ({ page }) => {
  const shop = await open(page, 'Product details')
  const add = shop.getByRole('button', { name: 'Lägg i varukorgen' })
  await expect(add).toBeVisible()
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await add.click()
  await expect(page.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    'Lägg i varukorgen',
  )
  await capture(page, 'workspace/inspector.png')
})
test('same product in Swedish and Polish', async ({ page }) => {
  const shop = await open(page, 'Product details')
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  for (const name of ['Toggle inspector', 'Toggle catalog', 'Compare languages']) {
    await page.getByRole('button', { name }).click()
  }
  await expect(
    page
      .frameLocator('iframe[title="Preview 1"]')
      .getByRole('button', { name: 'Lägg i varukorgen' }),
  ).toBeVisible()
  await expect(
    page
      .frameLocator('iframe[title="Preview 2"]')
      .getByRole('button', { name: 'Dodaj do koszyka' }),
  ).toBeVisible()
  await capture(page, 'workspace/compare.png')
})
test('Polish plural forms for 22 items', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1550 })
  await open(page, 'Checkout')
  await page.getByRole('button', { name: 'views.checkout.itemCount', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  await panel.getByLabel('Editing language').selectOption('pl')
  const count = panel.getByRole('spinbutton', { name: 'Preview count' })
  await count.fill('22')
  await count.blur()
  await expect(panel.getByRole('group', { name: 'Formatted message' })).toHaveText('22 produkty')
  const forms = panel.locator('.variant:visible')
  await expect(forms).toBeInViewport({ ratio: 1 })
  await capture(page, 'messages/plurals.png', forms)
})
test('shop navigation translations', async ({ page }) => {
  await open(page, 'Checkout')
  await page.getByRole('button', { name: 'Translation table', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Translation table' })
  await dialog.getByLabel('Namespace').selectOption('views.shop.nav')
  await dialog.getByLabel('Namespace').blur()
  await dialog.getByRole('searchbox').blur()
  await expect(dialog.getByRole('row')).toHaveCount(4)
  await capture(page, 'translations/table.png', dialog)
})
