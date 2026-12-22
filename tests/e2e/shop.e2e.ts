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
  const inspect = page.getByRole('button', { name: 'Inspect translations' })
  await expect(inspect).toHaveAttribute('aria-pressed', 'true')
  await inspect.click()
  await expect(inspect).toHaveAttribute('aria-pressed', 'false')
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
  const toolbar = page.getByRole('combobox', { name: 'Preview address' })
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(toolbar).toHaveValue('/shop/duna')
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
  await expect(toolbar).toHaveValue('/shop')
  await expect(sv.getByRole('heading', { name: 'Vårt kaffe' })).toBeVisible()
  await expect(pl.getByRole('heading', { name: 'Nasze kawy' })).toBeVisible()
  await sv.getByRole('link', { name: /Sol/ }).click()
  await expect(toolbar).toHaveValue('/shop/sol')
  await expect(pl.getByRole('heading', { name: 'Sol', exact: true })).toBeVisible()
  await compare.click()
  await expect(shop.getByRole('heading', { name: 'Sol', exact: true })).toBeVisible()
  const popup = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Open externally' }).click()
  const external = await popup
  await expect(external).toHaveURL(/\/shop\/sol$/)
  await expect(page.getByRole('button', { name: 'Back', exact: true })).toBeDisabled()
  await external.getByRole('link', { name: /Varukorg/ }).click()
  await expect(toolbar).toHaveValue('/shop/cart')
  await page.getByRole('button', { name: 'Return to embedded preview' }).click()
  await expect(shop.getByRole('heading', { name: 'Varukorgen är tom' })).toBeVisible()
})

test('tracks same-document navigation without resetting filters or exposing Studio options', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee shop', exact: true }).click()
  const shop = page.frameLocator('iframe[title="Application preview"]')
  const toolbar = page.getByRole('combobox', { name: 'Preview address' })
  // Wait for the preview connection before clicking the server-rendered filter.
  await expect(page.getByRole('button', { name: 'views.shop.catalog.title' })).toBeVisible()
  await shop.getByRole('button', { name: 'Espresso', exact: true }).click()
  await expect(shop.getByRole('article')).toHaveCount(2)
  const heading = shop.getByRole('heading', { name: 'Vårt kaffe' })
  await heading.evaluate(() =>
    history.pushState(null, '', '?tag=dark&__i18nStudio=rtl&tag=light#beans'),
  )
  await expect(toolbar).toHaveValue('/shop?tag=dark&tag=light#beans')
  await expect(shop.getByRole('article')).toHaveCount(2)
  await heading.evaluate(() => history.back())
  await expect(toolbar).toHaveValue('/shop')
  await expect(shop.getByRole('article')).toHaveCount(2)
  await page.getByRole('button', { name: 'Forward', exact: true }).click()
  await expect(toolbar).toHaveValue('/shop?tag=dark&tag=light#beans')
  await expect(page.locator('iframe')).toHaveAttribute('src', /shop\?tag=dark&tag=light#beans$/)
})

test('moves back and forward through preview routes and branches from the current product', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const back = button('Back')
  const forward = button('Forward')
  const shop = page.frameLocator('iframe[title="Application preview"]')
  const toolbar = page.getByRole('combobox', { name: 'Preview address' })
  await expect(back).toBeDisabled()
  await expect(forward).toBeDisabled()
  await button('Coffee shop').click()
  await expect(button('views.shop.catalog.title')).toBeVisible()
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(toolbar).toHaveValue('/shop/duna')
  await shop.getByRole('link', { name: /Varukorg/ }).click()
  await expect(toolbar).toHaveValue('/shop/cart')
  await back.click()
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  await expect(button('Product details')).toHaveAttribute('aria-current', 'page')
  await button('Reload preview').click()
  await expect(button('Compare languages')).toBeVisible()
  await forward.click()
  await expect(shop.getByRole('heading', { name: 'Varukorgen är tom' })).toBeVisible()
  await expect(forward).toBeDisabled()
  await back.click()
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  await shop.getByRole('link', { name: /Sol/ }).click()
  await expect(toolbar).toHaveValue('/shop/sol')
  await expect(forward).toBeDisabled()
  await button('Compare languages').click()
  await back.click()
  for (const index of [1, 2])
    await expect(
      page
        .frameLocator('iframe[title="Preview ' + index + '"]')
        .getByRole('heading', { name: 'Duna', exact: true }),
    ).toBeVisible()
  await back.click()
  await expect(toolbar).toHaveValue('/shop')
  await back.click()
  await expect(toolbar).toHaveValue('/checkout')
  await expect(back).toBeDisabled()
  await expect(forward).toBeEnabled()
})

test('edits the preview address without leaving Studio and shares the route with comparison panes', async ({
  page,
}) => {
  await page.goto('/')
  const address = page.getByRole('combobox', { name: 'Preview address' })
  const back = page.getByRole('button', { name: 'Back', exact: true })
  const shop = page.frameLocator('iframe[title="Application preview"]')
  await expect(address).toHaveValue('/checkout')
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await address.fill('/shop/sol')
  await address.press('Escape')
  await expect(address).toHaveValue('/checkout')
  await expect(page.getByRole('button', { name: 'Inspect translations' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await address.fill('https://other.example/shop')
  await address.press('Enter')
  await expect(page.getByRole('alert')).toContainText('Enter a path')
  await expect(address).toHaveAttribute('aria-invalid', 'true')
  await expect(back).toBeDisabled()
  await expect(shop.getByRole('heading', { name: 'Din varukorg' })).toBeVisible()
  await address.fill(' /shop/luna?size=250&__i18nLanguage=pl#notes ')
  await address.press('Enter')
  await expect(address).toHaveValue('/shop/luna?size=250#notes')
  await expect(shop.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible()
  await expect(shop.getByRole('button', { name: 'Lägg i varukorgen' })).toBeVisible()
  await expect(page.getByRole('alert')).toHaveCount(0)
  await page.getByRole('button', { name: 'Compare languages' }).click()
  await address.fill('http://localhost:3011/shop/alto')
  await page.getByRole('button', { name: 'Go to address' }).click()
  await expect(address).toHaveValue('/shop/alto')
  for (const index of [1, 2])
    await expect(
      page
        .frameLocator('iframe[title="Preview ' + index + '"]')
        .getByRole('heading', { name: 'Alto', exact: true }),
    ).toBeVisible()
  await back.click()
  await expect(address).toHaveValue('/shop/luna?size=250#notes')
  await expect(
    page
      .frameLocator('iframe[title="Preview 2"]')
      .getByRole('heading', { name: 'Luna', exact: true }),
  ).toBeVisible()
})

test('suggests preview views and recent routes by name or path with keyboard and pointer', async ({
  page,
}) => {
  await page.goto('/')
  const address = page.getByRole('combobox', { name: 'Preview address' })
  const list = page.getByRole('listbox', { name: 'Address suggestions' })
  const options = list.getByRole('option')
  await address.click()
  await expect(options).toHaveCount(5)
  await address.fill('coFFee')
  await expect(options).toHaveCount(1)
  await expect(options.first()).toContainText('Coffee shop')
  await address.press('ArrowDown')
  await expect(options.first()).toHaveAttribute('aria-selected', 'true')
  await address.press('Enter')
  await expect(address).toHaveValue('/shop')
  await expect(list).toHaveCount(0)
  const shop = page.frameLocator('iframe[title="Application preview"]')
  await shop.getByRole('link', { name: /Luna/ }).click()
  await expect(address).toHaveValue('/shop/luna')
  await page.getByRole('button', { name: 'Back', exact: true }).click()
  await expect(address).toHaveValue('/shop')
  await address.click()
  await expect(options.first()).toContainText('/shop/luna')
  await expect(options.filter({ hasText: '/checkout' })).toHaveCount(2)
  await address.fill('')
  await address.press('ArrowUp')
  await expect(options.last()).toHaveAttribute('aria-selected', 'true')
  await address.press('Escape')
  await expect(address).toHaveValue('/shop')
  await expect(list).toHaveCount(0)
  await page.setViewportSize({ width: 375, height: 780 })
  await address.fill('luna')
  await expect(options).toHaveCount(1)
  await options.first().click()
  await expect(shop.getByRole('heading', { name: 'Luna', exact: true })).toBeVisible()
  await expect(address).toHaveValue('/shop/luna')
  await expect(list).toHaveCount(0)
})

test('large catalogs scroll independently and filter by route or name', async ({ page }) => {
  await page.route('/', async (route) => {
    const response = await route.fetch()
    const html = await response.text()
    const body = html.replace(
      /(<script id="studio-project" type="application\/json">)([^<]+)/,
      (_, start, data) => {
        const project = JSON.parse(data)
        project.views.push(
          ...Array.from({ length: 100 }, (_, id) => ({
            name: 'Blend ' + id,
            path: '/shop/blends/' + id,
          })),
        )
        return start + JSON.stringify(project)
      },
    )
    await route.fulfill({ response, body })
  })
  await page.goto('/')
  const routes = page.getByRole('region', { name: 'Preview routes' })
  const routeButton = (path: string) => routes.getByRole('button', { name: path, exact: true })
  await routeButton('/shop').click()
  await routeButton('/shop/blends').click()
  await expect(routeButton('Blend 99')).toBeAttached()
  expect(
    await routes.evaluate(
      (el) => el.scrollHeight > el.clientHeight && el.clientHeight <= window.innerHeight * 0.4,
    ),
  ).toBe(true)
  await routeButton('/shop').click()
  await expect(routeButton('Blend 99')).toHaveCount(0)
  const filter = page.getByRole('searchbox', { name: 'Filter views' })
  await filter.fill('unknown')
  await expect(routes.getByText('No matching views')).toBeVisible()
  await filter.fill('coffee')
  await expect(routeButton('Coffee shop')).toBeVisible()
  await filter.fill('/shop/duna')
  await routeButton('Product details').click()
  await expect(routeButton('Product details')).toHaveAttribute('aria-current', 'page')
  await filter.fill('')
  await expect(routeButton('/shop')).toHaveAttribute('aria-expanded', 'true')
  await expect(routeButton('Product details')).toBeInViewport()
})

test('switches brewing illustrations by product and preview language', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Coffee shop', exact: true }).click()
  const shop = page.locator('iframe[title="Application preview"]').contentFrame()
  const card = shop.locator('details img')
  async function checkCard(language: string, method: string) {
    await expect(card).toHaveAttribute('src', '/media/' + language + '/' + method + '.png')
    await expect(card).toHaveAttribute('alt', '')
    await expect
      .poll(() => card.evaluate((image: HTMLImageElement) => image.naturalWidth))
      .toBeGreaterThan(0)
  }
  await shop.getByRole('link', { name: /Duna/ }).click()
  await checkCard('sv', 'espresso')
  await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
  await checkCard('pl', 'espresso')
  await expect(shop.getByText(/Zmiel drobno/)).toBeVisible()
  await shop.getByRole('link', { name: /Sol/ }).click()
  await checkCard('pl', 'filter')
  await page.getByRole('combobox', { name: 'Preview language' }).selectOption('sv')
  await checkCard('sv', 'filter')
})
