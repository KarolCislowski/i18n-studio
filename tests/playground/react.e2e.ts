import { execFileSync } from 'node:child_process'
import { resolve } from 'node:path'
import { readFileSync, writeFileSync, mkdirSync, rmSync, existsSync } from 'node:fs'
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

const site = 'apps/playground-react/.next-e2e/site'
const shop = site + '/src/features/shop/index.tsx'
const messages = site + '/src/shared/i18n/'
test('extracts React JSX into two catalogs and refreshes independent Compare frames', async ({
  page,
}) => {
  const original = readFileSync(shop, 'utf8')
  const sv = readFileSync(messages + 'sv.json', 'utf8')
  const pl = readFileSync(messages + 'pl.json', 'utf8')
  const source =
    original.replace('<main>', '<main><Shipping />') +
    '\nexport function Shipping(){return <small>Fri frakt</small>}\n'
  try {
    writeFileSync(shop, source)
    await page.goto('http://localhost:4403')
    const frame = page.frameLocator('iframe[title="Application preview"]')
    await expect(frame.getByText('Fri frakt')).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await frame.getByText('Fri frakt').click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await dialog.getByLabel('Key').fill('views.shop.shipping')
    await dialog.getByLabel('Polish translation').fill('Darmowa dostawa')
    await dialog.getByRole('button', { name: 'Create & replace' }).click()
    await expect(dialog).toContainText('useTranslations()')
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await expect(dialog).toBeHidden()
    expect(readFileSync(shop, 'utf8')).not.toContain('next-intl')
    await expect(frame.locator('[data-i18n-key="views.shop.shipping"]')).toHaveText('Fri frakt')
    await page.getByRole('button', { name: 'Compare languages' }).click()
    await expect(
      page.frameLocator('iframe[title="Preview 1"]').getByText('Fri frakt'),
    ).toBeVisible()
    await expect(
      page.frameLocator('iframe[title="Preview 2"]').getByText('Darmowa dostawa'),
    ).toBeVisible()
  } finally {
    writeFileSync(shop, original)
    writeFileSync(messages + 'sv.json', sv)
    writeFileSync(messages + 'pl.json', pl)
  }
})
test('links an inspected React image and renders the localized variant', async ({ page }) => {
  const original = readFileSync(shop, 'utf8')
  const dir = messages + 'media'
  expect(existsSync(dir)).toBe(false)
  execFileSync(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'media', 'init'],
    { cwd: site },
  )
  try {
    expect(existsSync(dir + '/server.ts')).toBe(false)
    expect(readFileSync(dir + '/client.ts', 'utf8')).toContain('use-intl')
    mkdirSync(site + '/public', { recursive: true })
    for (const locale of ['sv', 'pl'])
      writeFileSync(
        site + '/public/banner-' + locale + '.svg',
        '<svg xmlns="http://www.w3.org/2000/svg" width="100" height="50"><text y="20">' +
          locale +
          '</text></svg>',
      )
    writeFileSync(
      shop,
      original.replace('<main>', '<main><Banner />') +
        '\nexport function Banner(){return <img alt="Banner" src="/banner-sv.svg"/>}\n',
    )
    await page.goto('http://localhost:4403')
    const frame = page.frameLocator('iframe[title="Application preview"]')
    const image = frame.getByRole('img', { name: 'Banner' })
    await expect(image).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await image.click()
    await page
      .getByRole('region', { name: 'Media inspector' })
      .getByRole('button', { name: 'Link media' })
      .click()
    const dialog = page.getByRole('dialog', { name: 'Link media' })
    await dialog.getByLabel(/index.tsx/).check()
    await dialog.getByLabel('Media key').fill('store.banner')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await expect.poll(() => readFileSync(shop, 'utf8')).toContain('useLocalizedMedia()')
    const manifest = dir + '/manifest.json'
    const entries = JSON.parse(readFileSync(manifest, 'utf8'))
    entries['store.banner'].variants = { sv: '/banner-sv.svg', pl: '/banner-pl.svg' }
    writeFileSync(manifest, JSON.stringify(entries))
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
    await expect(image).toHaveAttribute('src', '/banner-pl.svg')
  } finally {
    writeFileSync(shop, original)
    rmSync(dir, { recursive: true, force: true })
    for (const code of ['sv', 'pl'])
      rmSync(site + '/public/banner-' + code + '.svg', { force: true })
  }
})

test('excludes a React label and links only selected repeated text with use-intl', async ({
  page,
}) => {
  const original = readFileSync(shop, 'utf8')
  const sv = readFileSync(messages + 'sv.json', 'utf8')
  const pl = readFileSync(messages + 'pl.json', 'utf8')
  const metadata = site + '/i18n-studio.metadata.json'
  const before = existsSync(metadata) ? readFileSync(metadata, 'utf8') : null
  try {
    writeFileSync(
      shop,
      original.replace('<main>', '<main><Offers />') +
        '\nexport function Offers(){return <><strong>Fika Club</strong><button>Skicka</button><label>Skicka</label><a href="/">Skicka</a></>}\n',
    )
    await page.goto('http://localhost:4403')
    const frame = page.frameLocator('iframe[title="Application preview"]')
    const club = frame.getByText('Fika Club')
    await expect(club).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await club.click()
    await page.getByRole('button', { name: 'Exclude from translation' }).click()
    await expect(page.getByRole('dialog', { name: 'Add key' })).toBeHidden()
    await expect(club).not.toHaveCSS('outline-style', 'dashed')
    await page.getByRole('button', { name: 'Find repeated text' }).click()
    const dialog = page.getByRole('dialog', { name: 'Repeated project text' })
    await dialog.getByRole('button', { name: /Skicka.*3 occurrences/ }).click()
    await dialog.getByRole('button', { name: 'Select Button (1)' }).click()
    await dialog.getByRole('checkbox', { name: /Link.*Offers/ }).check()
    await dialog.getByLabel('Shared key').fill('actions.send')
    await dialog.getByLabel('Translation (pl)').fill('Wyślij')
    await dialog.getByRole('button', { name: 'Review 2 occurrences' }).click()
    await dialog.getByRole('button', { name: 'Apply 2 replacements' }).click()
    await expect(dialog.getByRole('status')).toContainText('actions.send')
    const updated = readFileSync(shop, 'utf8')
    expect(updated).toContain("<button>{t('actions.send')}</button><label>Skicka</label>")
    expect(updated).not.toContain('next-intl')
    expect(JSON.parse(readFileSync(messages + 'pl.json', 'utf8')).actions.send).toBe('Wyślij')
  } finally {
    writeFileSync(shop, original)
    writeFileSync(messages + 'sv.json', sv)
    writeFileSync(messages + 'pl.json', pl)
    if (before === null) rmSync(metadata, { force: true })
    else writeFileSync(metadata, before)
  }
})
