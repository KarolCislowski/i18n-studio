import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

test('opens a guide by keyboard, follows the outline and copies setup commands', async ({
  page,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await page.goto('/')
  await page.keyboard.press('Control+k')
  const search = page.getByRole('searchbox')
  await expect(search).toBeFocused()
  await search.fill('zzzz')
  await expect(page.getByText('No results found')).toBeVisible()
  await search.fill('install')
  await checkAccessibility(page, 'search')
  await search.press('Enter')
  await expect(page).toHaveURL(/docs\/start\/install\//)
  await page.getByRole('link', { name: 'Install the package', exact: true }).click()
  await expect(page).toHaveURL(/#package$/)
  await page.getByRole('button', { name: 'Yarn', exact: true }).click()
  await expect(page.getByRole('button', { name: 'Yarn', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: 'Copy command' }).first().click()
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    'yarn add -D dev-i18n-studio',
  )
  await checkAccessibility(page, 'installation')
})
test('keeps an explicit theme across reloads, supports zoom and returns focus', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  const theme = page.getByRole('button', { name: 'Use light theme' })
  await expect(theme).toBeVisible()
  await checkAccessibility(page, 'dark intro')
  await theme.click()
  await page.reload()
  await expect(page.getByRole('button', { name: 'Use dark theme' })).toBeVisible()
  const zoom = page.getByRole('button', { name: 'Enlarge illustration' })
  await zoom.click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(zoom).toBeFocused()
  await checkAccessibility(page, 'light intro')
  await page.getByRole('link', { name: 'Explore', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Explore features')
  await checkAccessibility(page, 'gallery')
})
test('navigates a phone drawer and finds a draft with arrow keys', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await page.getByRole('dialog').getByRole('link', { name: 'Add a language' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Add a language')
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await checkAccessibility(page, 'mobile dark guide')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360)
  await page.keyboard.press('Meta+k')
  const search = page.getByRole('searchbox')
  await search.fill('draft')
  await search.press('ArrowDown')
  await search.press('Enter')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Translation table')
})

test('finds CLI flags and keeps the selected theme when changing pages', async ({ page }) => {
  await page.goto('/learn/')
  await page.getByRole('button', { name: 'Use dark theme' }).click()
  await page.getByRole('button', { name: /Search doc/ }).click()
  const field = page.getByRole('searchbox')
  await field.fill('--format json')
  await expect(page.getByRole('dialog').getByRole('link', { name: /CLI commands/ })).toBeVisible()
  await field.press('Enter')
  await expect(page.getByRole('table')).toContainText('report --format json')
  await expect(page.getByRole('button', { name: 'Use light theme' })).toBeVisible()
  await checkAccessibility(page, 'dark reference')
})

test('keeps section links available at narrow widths', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 710 })
  await page.goto('/docs/start/install/')
  await page.getByText('On this page', { exact: true }).filter({ visible: true }).click()
  await page.getByRole('link', { name: 'Start the wizard' }).click()
  await expect(page).toHaveURL(/#init$/)
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
})

test('all public destinations load at phone width without clipped content', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 680 })
  await page.goto('/')
  const hrefs = await page
    .locator('a[href^="/"]')
    .evaluateAll((anchors) => Array.from(new Set(anchors.map((a) => a.getAttribute('href')))))
  expect(hrefs.length).toBeGreaterThan(10)
  for (const path of hrefs) {
    if (!path) throw Error('Missing link')
    const response = await page.goto(path)
    expect(response?.ok(), path).toBe(true)
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
    await page.evaluate(() => document.fonts.ready)
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
      path,
    ).toBeLessThanOrEqual(320)
  }
})
