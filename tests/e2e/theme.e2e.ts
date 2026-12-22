import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('Studio theme follows the system until overridden and leaves the preview independent @a11y', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' })
  await page.goto('/')
  const theme = page.getByRole('combobox', { name: 'Studio theme' })
  const header = page.locator('header').first()
  const preview = page.frameLocator('iframe[title="Application preview"]').locator('html')
  const prefersDark = () =>
    preview.evaluate(
      (el) => el.ownerDocument.defaultView!.matchMedia('(prefers-color-scheme: dark)').matches,
    )
  await expect(theme).toHaveValue('system', { timeout: 2000 })
  const light = await header.evaluate((el) => getComputedStyle(el).backgroundColor)
  await page.emulateMedia({ colorScheme: 'dark' })
  await expect(header).not.toHaveCSS('background-color', light)
  await theme.selectOption('light')
  await expect(header).toHaveCSS('background-color', light)
  expect(await prefersDark()).toBe(true)
  await page.emulateMedia({ colorScheme: 'light' })
  await theme.selectOption('dark')
  await expect(header).not.toHaveCSS('background-color', light)
  expect(await prefersDark()).toBe(false)
  await page.reload()
  await expect(theme).toHaveValue('dark')
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await checkAccessibility(page, 'Dark workspace')
  await theme.selectOption('system')
  await expect(header).toHaveCSS('background-color', light)
})

test('theme remains usable when storage is blocked', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Blocked')
      },
    }),
  )
  await page.goto('/')
  const theme = page.getByRole('combobox', { name: 'Studio theme' })
  await expect(theme).toHaveValue('system', { timeout: 2000 })
  await theme.selectOption('dark')
  await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
})

test('key search uses the surrounding field surface and muted placeholder in dark Studio', async ({
  page,
}) => {
  await page.goto('/')
  await page.getByLabel('Studio theme').selectOption('dark')
  const field = page.getByRole('searchbox', { name: 'Search keys' })
  await expect(field).toBeVisible()
  expect(
    await field.evaluate((el) => {
      const label = getComputedStyle(el.closest('label')!)
      return (
        getComputedStyle(el).backgroundColor === label.backgroundColor &&
        getComputedStyle(el, '::placeholder').color === label.color
      )
    }),
  ).toBe(true)
})
