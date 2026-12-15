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
  await expect(page.getByRole('heading', { name: 'Sol', exact: true })).toBeVisible()
  await fits()
  await page.getByRole('button', { name: 'Lägg i varukorgen' }).click()
  await page.goto('http://localhost:3011/shop/cart')
  await expect(page.getByRole('link', { name: 'Sol', exact: true })).toBeVisible()
  await fits()
  await page.getByRole('button', { name: 'Ta bort' }).click()
  await expect(page.getByRole('heading', { name: 'Varukorgen är tom' })).toBeVisible()
})

test('follows shop navigation on reload and from either comparison pane', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee shop', exact: true }).click()
  const shop = page.frameLocator('iframe[title="Application preview"]')
  const toolbar = page.locator('.toolbar code')
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(toolbar).toHaveText('/shop/duna')
  await expect(page.getByRole('button', { name: 'Product details' })).toHaveAttribute(
    'aria-current',
    'page',
  )
  await page.getByRole('button', { name: 'Reload preview' }).click()
  await expect(shop.getByRole('heading', { name: 'Duna' })).toBeVisible()
  await expect(page.locator('iframe')).toHaveAttribute('src', /\/shop\/duna$/)
  await compare.click()
  const sv = page.frameLocator('iframe[title="Preview 1"]')
  const pl = page.frameLocator('iframe[title="Preview 2"]')
  await expect(sv.getByRole('button', { name: 'Lägg i varukorgen' })).toBeVisible()
  await pl.getByRole('link', { name: 'Wszystkie kawy' }).click()
  await expect(toolbar).toHaveText('/shop')
  await expect(sv.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  await expect(pl.getByRole('heading', { name: 'Nasze kawy' })).toBeVisible()
  await sv.getByRole('link', { name: /Sol/ }).click()
  await expect(toolbar).toHaveText('/shop/sol')
  await expect(pl.getByRole('heading', { name: 'Sol', exact: true })).toBeVisible()
  await compare.click()
  await expect(shop.getByRole('heading', { name: 'Sol', exact: true })).toBeVisible()
  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Open externally' }).click()
  const external = await popup
  await expect(external).toHaveURL(/\/shop\/sol$/)
  await external.getByRole('link', { name: /Varukorg/ }).click()
  await expect(toolbar).toHaveText('/shop/cart')
  await page.getByRole('button', { name: 'Return to embedded preview' }).click()
  await expect(shop.getByRole('heading', { name: 'Varukorgen är tom' })).toBeVisible()
})

test('tracks same-document navigation without resetting filters or exposing Studio options', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee shop', exact: true }).click()
  const shop = page.frameLocator('iframe[title="Application preview"]')
  const toolbar = page.locator('.toolbar code')
  await shop.getByRole('button', { name: 'Espresso', exact: true }).click()
  const heading = shop.getByRole('heading', { name: 'Vårt kaffe' })
  await heading.evaluate(() =>
    history.pushState(null, '', '?tag=dark&__i18nStudio=rtl&tag=light#beans'),
  )
  await expect(toolbar).toHaveText('/shop?tag=dark&tag=light#beans')
  await expect(shop.getByRole('article')).toHaveCount(2)
  await heading.evaluate(() => history.back())
  await expect(toolbar).toHaveText('/shop')
  await expect(shop.getByRole('article')).toHaveCount(2)
})
