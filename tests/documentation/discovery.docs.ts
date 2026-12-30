import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

test('presents the product and keeps Introduction under Documentation', async ({ page }) => {
  await page.goto('/')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Translate your app')
  await expect(page.locator('main')).toContainText('React + Vite')
  await expect(page.getByRole('link', { name: 'Get started', exact: true })).toHaveAttribute(
    'href',
    '/docs/start/install/',
  )
  await checkAccessibility(page, 'landing page')
  await page.getByRole('link', { name: 'Documentation', exact: true }).click()
  await expect(page).toHaveURL(/\/docs\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Introduction')
  await page.getByRole('link', { name: 'i18n Studio', exact: true }).click()
  await expect(page.getByRole('link', { name: 'Explore features', exact: true })).toHaveAttribute(
    'href',
    '/explore/',
  )
})

test('switches real screenshots and opens their guides', async ({ page }) => {
  await page.goto('/')
  const tour = page.getByRole('region', { name: 'Studio preview' })
  for (const [name, file, slug] of [
    ['Workspace', 'workspace/overview', 'workspace/tour'],
    ['Inspect', 'workspace/inspector', 'workspace/inspect'],
    ['Compare', 'workspace/compare', 'workspace/compare'],
    ['Table', 'translations/table', 'translations/table'],
  ] as const) {
    const toggle = tour.getByRole('button', { name, exact: true })
    await toggle.press('Enter')
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(tour.getByRole('img')).toHaveAttribute('src', '/screenshots/' + file + '.png')
    await expect(tour.getByRole('link')).toHaveAttribute('href', '/docs/' + slug + '/')
  }
  await tour.getByRole('button', { name: 'Enlarge screenshot' }).click()
  await expect(page.getByRole('dialog').getByRole('img')).toHaveAttribute(
    'src',
    '/screenshots/translations/table.png',
  )
  await page.keyboard.press('Escape')
  await tour.getByRole('link').click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Translation table')
})

test('filters all eleven workflows and links each one to a live article', async ({
  page,
  request,
}) => {
  await page.goto('/explore/')
  const examples = page.getByRole('list', { name: 'Feature guides' }).locator('a[href^="/docs/"]')
  await expect(examples).toHaveCount(11)
  for (const example of await examples.all()) {
    const url = await example.getAttribute('href')
    if (!url) throw Error('Missing guide')
    expect(url).toMatch(/^\/docs\//)
    const response = await request.get(url)
    expect(response.status(), url).toBe(200)
  }
  await page.getByRole('button', { name: 'Migration', exact: true }).click()
  await expect(examples).toHaveCount(3)
  await page.getByRole('button', { name: 'All features', exact: true }).click()
  await expect(examples).toHaveCount(11)
  await page.getByRole('link', { name: /One key for several buttons/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Link repeated text')
})

test('uses the tour and feature filters on a narrow dark screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.goto('/')
  await checkAccessibility(page, 'dark mobile landing')
  await page.getByRole('button', { name: 'Compare', exact: true }).click()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('link', { name: 'Explore features', exact: true }).click()
  await page.getByRole('button', { name: 'Translation', exact: true }).click()
  await checkAccessibility(page, 'dark mobile gallery')
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320)
  await page.getByRole('link', { name: /Plural forms/ }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Plural forms')
})
