import { expect, test } from '@playwright/test'

test('browses the coffee shop, inspects product copy and orders in Polish', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee shop', exact: true }).click()
  const shop = page.locator('iframe[title="Application preview"]').contentFrame()
  await expect(shop.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  await expect(shop.getByRole('article')).toHaveCount(6)
  const key = (name: string) =>
    page.getByRole('button', { name: 'views.shop.' + name, exact: true })
  await expect(key('catalog.title')).toBeVisible()
  await expect(key('notes.sol')).toBeVisible()
  await shop.getByRole('button', { name: 'Espresso', exact: true }).click()
  await expect(shop.getByRole('article')).toHaveCount(2)
  await expect(key('notes.sol')).toHaveCount(0)
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  await expect(key('catalog.title')).toHaveCount(0)
  await expect(key('product.method')).toBeVisible()
  await key('product.add').click()
  await expect(page.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    'Lägg i varukorgen',
  )
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
  await shop.getByRole('button', { name: 'Dodaj do koszyka' }).click()
  await expect(shop.getByRole('status')).toContainText('Dodano do koszyka')
  await shop
    .getByRole('link', { name: /Koszyk/ })
    .first()
    .click()
  await expect(shop.getByText('1 opakowanie', { exact: true })).toBeVisible()
  await expect(shop.getByTestId('total')).toContainText('188')
  await shop.getByRole('radio', { name: 'Odbiór w Malmö' }).check()
  await expect(shop.getByTestId('total')).toContainText('149')
  await shop.getByRole('radio', { name: 'Kurier' }).check()
  await shop.getByRole('button', { name: 'Zwiększ ilość' }).click()
  await expect(shop.getByText('2 opakowania', { exact: true })).toBeVisible()
  await expect(shop.getByTestId('total')).toContainText('298')
  await shop.getByRole('button', { name: 'Złóż zamówienie testowe' }).click()
  await expect(shop.getByRole('heading', { name: 'Dziękujemy za zamówienie!' })).toBeVisible()
  await shop
    .getByRole('link', { name: /Koszyk/ })
    .first()
    .click()
  await expect(shop.getByRole('heading', { name: 'Koszyk jest pusty' })).toBeVisible()
})

test('filters and sorts the shop at phone width and keeps cart lines across pages', async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 780 })
  await page.goto('http://localhost:3011/shop')
  const search = page.getByRole('searchbox')
  await search.fill('xyz')
  await expect(page.getByText('Inga träffar')).toBeVisible()
  await page.getByRole('button', { name: 'Rensa filter' }).click()
  await page.getByRole('combobox', { name: 'Sortera' }).selectOption('low')
  await expect(page.getByRole('article').first()).toContainText('Sol')
  const fits = async () =>
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth),
    ).toBe(true)
  await fits()
  await page.getByRole('link', { name: /Sol/ }).click()
  await fits()
  await page.getByRole('button', { name: 'Lägg i varukorgen' }).click()
  await page.goto('http://localhost:3011/shop/cart')
  await expect(page.getByRole('link', { name: 'Sol', exact: true })).toBeVisible()
  await fits()
  await page.getByRole('button', { name: 'Ta bort' }).click()
  await expect(page.getByRole('heading', { name: 'Varukorgen är tom' })).toBeVisible()
})
