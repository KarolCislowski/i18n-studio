import { readFileSync, writeFileSync } from 'node:fs'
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

test('switches the live locale, keeps Compare frames independent and restores the profile', async ({
  page,
}) => {
  await page.goto('http://localhost:4403')
  const frame = page.frameLocator('iframe[title="Application preview"]')
  const language = page.getByRole('combobox', { name: 'Preview language' })
  await expect(language).toBeVisible()
  await expect(frame.locator('h1')).toHaveAttribute('data-i18n-key', 'views.shop.catalog.title')
  await language.selectOption('pl')
  await expect(frame.getByRole('heading', { name: 'Nasze kawy' })).toBeVisible()
  await page.getByRole('button', { name: 'Reload preview' }).click()
  await expect(frame.locator('html')).toHaveAttribute('lang', 'pl')
  await language.selectOption('profile')
  await expect(frame.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await compare.click()
  const sv = page.frameLocator('iframe[title="Preview 1"]')
  const pl = page.frameLocator('iframe[title="Preview 2"]')
  await expect(sv.locator('h1')).toHaveText('Vårt kaffe')
  await expect(pl.locator('h1')).toHaveText('Nasze kawy')
  await pl.getByRole('link', { name: /Duna/ }).click()
  await expect(pl.getByRole('button', { name: 'Dodaj do koszyka' })).toBeVisible()
  await expect(sv.getByRole('button', { name: 'Lägg i varukorgen' })).toBeVisible()
  await compare.click()
  await expect(frame.locator('html')).toHaveAttribute('lang', 'sv')
})

test('reloads edited messages in the active preview without changing the saved language', async ({
  page,
}) => {
  const file = 'apps/playground-react/.next-e2e/site/src/shared/i18n/pl.json'
  const original = readFileSync(file, 'utf8')
  await page.goto('http://localhost:4403')
  const frame = page.frameLocator('iframe[title="Application preview"]')
  const language = page.getByRole('combobox', { name: 'Preview language' })
  await language.selectOption('pl')
  await expect(frame.locator('h1')).toHaveText('Nasze kawy')
  try {
    writeFileSync(file, original.replace('Nasze kawy', 'Kawy sezonowe'))
    await expect(frame.locator('h1')).toHaveText('Kawy sezonowe')
    await expect(language).toHaveValue('pl')
    await language.selectOption('profile')
    await expect(frame.locator('h1')).toHaveText('Vårt kaffe')
  } finally {
    writeFileSync(file, original)
  }
})

test('inspects an ICU result count and ignores preview messages sent by the wrong window', async ({
  page,
}) => {
  await page.goto('http://localhost:4403')
  const frame = page.frameLocator('iframe[title="Application preview"]')
  const count = frame.locator('[data-i18n-key="views.shop.catalog.results"]')
  await expect(count).toHaveText('6 kaffesorter')
  await count.evaluate(() => {
    window.postMessage({ type: 'i18n:preview', mode: 'pl' }, location.origin)
  })
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await count.click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await expect(inspector.getByText('views.shop.catalog.results', { exact: true })).toBeVisible()
  await expect(frame.locator('html')).toHaveAttribute('lang', 'sv')
})
