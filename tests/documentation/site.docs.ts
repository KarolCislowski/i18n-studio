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
  await page.goto('/docs/')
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

for (const guide of [
  'workspace/tour',
  'workspace/inspect',
  'workspace/compare',
  'messages/plurals',
  'translations/table',
]) {
  test(`shows a captioned Studio screenshot on ${guide}`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.emulateMedia({ colorScheme: 'dark' })
    await page.goto('/docs/' + guide + '/')
    const figure = page.locator('figure').first()
    const enlarge = figure.getByRole('button', { name: /Enlarge/ })
    const image = enlarge.getByRole('img')
    await expect(image).toHaveAttribute('alt', /.{20,}/)
    await expect(figure.locator('figcaption')).toHaveText(/.{20,}/)
    await image.scrollIntoViewIfNeeded()
    await expect
      .poll(() => image.evaluate((node) => (node as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(200)
    const imageBox = await image.boundingBox()
    const iconBox = await enlarge.locator('svg').boundingBox()
    if (!imageBox || !iconBox) throw new Error('Missing screenshot or zoom control')
    expect(iconBox.y).toBeGreaterThanOrEqual(imageBox.y + imageBox.height)
    const width = await image.evaluate((el) => el.clientWidth)
    await enlarge.click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('img')).toHaveAttribute(
      'src',
      (await image.getAttribute('src')) ?? '',
    )
    expect(await dialog.getByRole('img').evaluate((el) => el.clientWidth)).toBeGreaterThan(width)
    const viewport = dialog.getByRole('region', { name: 'Image preview' })
    await dialog.getByRole('button', { name: /Close/ }).focus()
    await page.keyboard.press('Tab')
    await expect(viewport).toBeFocused()
    await page.keyboard.press('ArrowRight')
    await expect.poll(() => viewport.evaluate((node) => node.scrollLeft)).toBeGreaterThan(0)
    await checkAccessibility(page, 'zoomed ' + guide)
    await expect(dialog.getByRole('button', { name: /Close/ })).toBeInViewport()
    await page.keyboard.press('Escape')
    await expect(enlarge).toBeFocused()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  })
}
