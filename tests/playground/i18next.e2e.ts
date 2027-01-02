import { readFileSync, writeFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'

const studio = 'http://localhost:4404'
test('inspects direct calls and Trans with the existing provider', async ({ page }) => {
  await page.goto(studio)
  const frame = page.frameLocator('iframe[title="Application preview"]')
  await expect(frame.locator('h1')).toHaveText('Din beställning')
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  for (const [text, key] of [
    ['Din beställning', 'shop.checkout.title'],
    ['Fri frakt', 'common.shipping'],
  ] as const) {
    const target = frame.getByText(text, { exact: true })
    await expect(target).toHaveAttribute('data-i18n-key', key)
    const inspect = page.getByRole('button', { name: 'Inspect translations' })
    if ((await inspect.getAttribute('aria-pressed')) !== 'true') await inspect.click()
    await target.click()
    await expect(inspector.getByText(key, { exact: true })).toBeVisible()
  }
})
test('keeps the profile independent of overrides, Compare and refreshed JSON', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Polski' }).click()
  await expect(page.locator('h1')).toHaveText('Twoje zamówienie')
  await page.goto(studio)
  const frame = page.frameLocator('iframe[title="Application preview"]')
  const locale = page.getByRole('combobox', { name: 'Preview language' })
  await expect(frame.locator('h1')).toHaveText('Twoje zamówienie')
  await locale.selectOption('sv')
  await expect(frame.locator('h1')).toHaveText('Din beställning')
  const file = 'apps/playground-i18next/.next-e2e/site/src/shared/shop/sv.json'
  const original = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, original.replace('Din beställning', 'Din varukorg'))
    await expect(frame.locator('h1')).toHaveText('Din varukorg')
    await expect(locale).toHaveValue('sv')
  } finally {
    writeFileSync(file, original)
  }
  await expect(frame.locator('h1')).toHaveText('Din beställning')
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await compare.click()
  await expect(page.frameLocator('iframe[title="Preview 1"]').locator('h1')).toHaveText(
    'Din beställning',
  )
  await expect(page.frameLocator('iframe[title="Preview 2"]').locator('h1')).toHaveText(
    'Twoje zamówienie',
  )
  await compare.click()
  await locale.selectOption('profile')
  await expect(frame.locator('h1')).toHaveText('Twoje zamówienie')
  await page.goto('/')
  await expect(page.locator('h1')).toHaveText('Twoje zamówienie')
})
test('ships no Studio markers or external requests in production', async ({ page }) => {
  const origin = 'http://localhost:4174'
  const external: string[] = []
  await page.route('**/*', (route) => {
    if (new URL(route.request().url()).origin === origin) return route.continue()
    external.push(route.request().url())
    return route.abort()
  })
  await page.goto(origin + '/?__i18nLanguage=pl')
  await expect(page.locator('h1')).toHaveText('Din beställning')
  await expect(page.locator('[data-i18n-key],[data-i18n-static]')).toHaveCount(0)
  await page.getByRole('button', { name: 'Polski' }).click()
  await expect(page.locator('h1')).toHaveText('Twoje zamówienie')
  expect(external).toEqual([])
})

test('extracts a checkout label using the existing namespace and prefix', async ({ page }) => {
  const site = 'apps/playground-i18next/.next-e2e/site/src/'
  const file = site + 'features/checkout/index.tsx'
  const paths = [file, site + 'shared/shop/sv.json', site + 'shared/shop/pl.json']
  const originals = paths.map((path) => readFileSync(path, 'utf8'))
  try {
    writeFileSync(file, originals[0]!.replace('<main>', '<main><small>Tillbaka</small>'))
    await page.goto(studio)
    const frame = page.frameLocator('iframe[title="Application preview"]')
    await expect(frame.getByText('Tillbaka')).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await frame.getByText('Tillbaka').click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await dialog.getByLabel('Key').fill('shop.checkout.back')
    await dialog.getByLabel('Polish translation').fill('Wstecz')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText("label('back')")
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await expect(dialog).toBeHidden()
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
    await expect(frame.locator('[data-i18n-key="shop.checkout.back"]')).toHaveText('Wstecz')
  } finally {
    paths.forEach((path, index) => writeFileSync(path, originals[index]!))
  }
})

test('reviews and renames a prefixed key in the native checkout', async ({ page }) => {
  const site = 'apps/playground-i18next/.next-e2e/site/src/'
  const file = site + 'features/checkout/index.tsx'
  const paths = [file, site + 'shared/shop/sv.json', site + 'shared/shop/pl.json']
  const originals = paths.map((path) => readFileSync(path, 'utf8'))
  try {
    await page.goto(studio)
    const frame = page.frameLocator('iframe[title="Application preview"]')
    await expect(frame.locator('h1')).toHaveText('Din beställning')
    await page.getByRole('button', { name: 'Key usage' }).click()
    const dialog = page.getByRole('dialog', { name: 'Key usage' })
    await dialog.getByLabel('Filter keys or files').fill('shop.checkout.title')
    await dialog.getByRole('button', { name: 'Manage shop.checkout.title' }).click()
    await expect(dialog.getByRole('button', { name: 'Review deletion' })).toBeDisabled()
    await dialog.getByLabel('New key').fill('shop.checkout.heading')
    await dialog.getByRole('button', { name: 'Review move' }).click()
    await expect(dialog.locator('ins')).toHaveText("'heading'")
    expect(readFileSync(file, 'utf8')).toBe(originals[0])
    await dialog.getByRole('button', { name: 'Apply move' }).click()
    await expect(dialog.getByRole('status')).toContainText('shop.checkout.heading')
    await expect(frame.locator('[data-i18n-key="shop.checkout.heading"]')).toHaveText(
      'Din beställning',
    )
    expect(JSON.parse(readFileSync(paths[2]!, 'utf8')).checkout.heading).toBe('Twoje zamówienie')
  } finally {
    paths.forEach((path, index) => writeFileSync(path, originals[index]!))
  }
})
