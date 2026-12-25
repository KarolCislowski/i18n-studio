import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

test('illustrates market setup, scoped comparison and coverage in both themes', async ({
  page,
}) => {
  await page.goto('/docs/media/library/')
  const main = page.locator('main')
  for (const phrase of [
    'dev-i18n-studio media upgrade',
    'Settings → Markets',
    '__i18nMarket',
    'Require a market',
    'Coverage market',
    'Missing links',
  ]) {
    await expect(main).toContainText(phrase, { timeout: 2000 })
  }
  for (const name of ['markets', 'override', 'stores', 'coverage']) {
    const image = main.locator('img[src*="/media/' + name + '.png"]').first()
    await image.scrollIntoViewIfNeeded()
    await expect
      .poll(() => image.evaluate((el) => (el as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(300)
  }
  await checkAccessibility(page, 'Media markets')
  await page.emulateMedia({ colorScheme: 'dark' })
  await page.setViewportSize({ width: 375, height: 780 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
    .toBe(true)
  await checkAccessibility(page, 'Media markets mobile')
})
