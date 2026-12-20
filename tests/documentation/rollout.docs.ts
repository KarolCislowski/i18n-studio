import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'
const groups = {
  translations: ['table', 'changes'],
  languages: ['add', 'draft', 'fallbacks', 'activate', 'archive'],
  transfer: ['export', 'import'],
  quality: ['health', 'migration', 'diagnostics', 'pseudo', 'ci'],
}
for (const [group, slugs] of Object.entries(groups)) {
  test('illustrates ' + group + ' and connects the workflow', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.emulateMedia({ colorScheme: 'dark' })
    for (const [index, slug] of slugs.entries()) {
      const path = '/docs/' + group + '/' + slug + '/'
      if (index) await page.locator('main a.next').click()
      else await page.goto(path)
      await expect(page).toHaveURL(new RegExp(path + '$'), { timeout: 2500 })
      await expect(page.locator('main section').nth(2)).toBeAttached()
      if (slug === 'ci') {
        await expect(page.locator('main')).toContainText('--baseline')
        await expect(page.locator('main pre').nth(1)).toBeVisible()
      } else {
        const pics = page.locator('main figure')
        await expect(pics.first()).toBeVisible({ timeout: 2000 })
        for (const pic of await pics.all()) {
          await pic.scrollIntoViewIfNeeded()
          await expect(pic.locator('figcaption')).toBeVisible()
          await expect(pic.locator('.art img')).toHaveAttribute('alt', /.{20,}/)
          await pic.getByRole('button', { name: 'Enlarge screenshot' }).click()
          await expect(page.getByRole('dialog')).toBeVisible()
          await page.keyboard.press('Escape')
        }
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    }
    await checkAccessibility(page, group)
  })
}
test('offers three sample exports of the same namespace', async ({ page }) => {
  await page.goto('/docs/transfer/export/')
  for (const format of ['json', 'csv', 'xlsx']) {
    const link = page.getByRole('link', { name: 'Download ' + format.toUpperCase() })
    await expect(link).toBeVisible({ timeout: 2000 })
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44)
    const download = page.waitForEvent('download')
    await link.click()
    expect((await download).suggestedFilename()).toBe('ui-pl.' + format)
  }
})
