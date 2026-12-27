import { test, expect } from '@playwright/test'

test('opens the configured React views from Studio', async ({ page }) => {
  await page.goto('http://localhost:4403')
  const shop = page.frameLocator('iframe[title="Application preview"]')
  await expect(shop.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  await page.getByRole('button', { name: 'Product details', exact: true }).click()
  await expect(shop.getByRole('heading', { name: 'Duna' })).toBeVisible()
  await page.getByRole('button', { name: 'Empty cart', exact: true }).click()
  await expect(shop.getByText('Varukorgen är tom')).toBeVisible()
})

test('filters coffee and places a local demo order in Polish', async ({ page }) => {
  await page.goto('/shop')
  await expect(page.getByRole('article')).toHaveCount(6)
  await page.getByRole('button', { name: 'Espresso', exact: true }).click()
  await expect(page.getByRole('article')).toHaveCount(2)
  await page.getByRole('link', { name: /Duna/ }).click()
  await page.getByRole('button', { name: 'Polski' }).click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'pl')
  await page.getByRole('button', { name: 'Dodaj do koszyka' }).click()
  await page
    .getByRole('link', { name: /Koszyk/ })
    .first()
    .click()
  await page.getByRole('button', { name: /Zwiększ ilość/ }).click()
  await expect(page.getByTestId('total')).toContainText('298')
  await page.goto('/shop/cart?cart=empty')
  await expect(page.getByText('Koszyk jest pusty')).toBeVisible()
  await page.goto('/shop/cart')
  await expect(page.getByTestId('total')).toContainText('298')
  await page.getByRole('button', { name: 'Złóż zamówienie testowe' }).click()
  await expect(page.getByText('Dziękujemy za zamówienie!')).toBeVisible()
  await page.reload()
  await expect(page.getByText('Koszyk jest pusty')).toBeVisible()
})

test('supports small screens, no results and unknown coffee addresses', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  for (const path of ['/shop', '/shop/duna', '/shop/cart']) {
    await page.goto(path)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
  await page.goto('/shop/unknown')
  await expect(page.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  await page.getByRole('searchbox').fill('Missing')
  await expect(page.getByText('Inga träffar')).toBeVisible()
  await page.getByRole('button', { name: 'Rensa filter' }).click()
  await expect(page.getByRole('article')).toHaveCount(6)
})

test('keeps the catalog usable when browser storage is blocked', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'sessionStorage', {
      get() {
        throw new DOMException('Storage blocked', 'SecurityError')
      },
    }),
  )
  await page.goto('/shop')
  await page.getByRole('button', { name: 'Polski' }).click()
  await expect(page.getByRole('heading', { name: 'Nasze kawy' })).toBeVisible()
})

test('renders a direct product address in production without Studio', async ({ page }) => {
  const origin = 'http://localhost:4173'
  const external: string[] = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    external.push(route.request().url())
    return route.abort()
  })
  await page.goto(origin + '/shop/duna')
  await expect(page.getByRole('heading', { name: 'Duna' })).toBeVisible()
  expect(external).toEqual([])
  await expect(page.locator('[data-i18n-key],[data-i18n-static]')).toHaveCount(0)
  await page.goto(origin + '/shop')
  await expect(page.getByRole('article')).toHaveCount(6)
})
