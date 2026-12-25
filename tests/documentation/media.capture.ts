import { expect, test } from '@playwright/test'
import { copyFileSync, unlinkSync } from 'node:fs'
import { button, capture, checkout } from './captureTools'
import { root } from './demoFiles'

test('media library, comparison and suggested groups', async ({ page }) => {
  await checkout(page)
  await button(page, 'Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await expect
    .poll(() => library.evaluate((el) => el.scrollWidth <= el.clientWidth), { timeout: 2000 })
    .toBe(true)
  await expect(library.locator('canvas:visible')).toHaveCount(2)
  await capture(page, 'media/library.png', library)
  await button(page, 'Compare shop.brew.espresso').click()
  const pair = page.getByRole('dialog', { name: 'Compare media' })
  await expect(pair.locator('canvas:visible')).toHaveCount(2)
  await capture(page, 'media/compare.png', pair)
  await page.keyboard.press('Escape')
  await page.setViewportSize({ width: 1600, height: 1200 })
  const files = ['sv', 'pl'].map((locale) => root + 'public/media/' + locale + '/recipe.png')
  try {
    for (const file of files) copyFileSync(file.replace('recipe.png', 'espresso.png'), file)
    await button(page, 'Discover media').click()
    const discovery = page.getByRole('dialog', { name: 'Discover media' })
    await button(page, 'Select suggested groups').click()
    await expect(discovery.locator('canvas:visible')).toHaveCount(2)
    await capture(page, 'media/discovery.png', discovery)
  } finally {
    for (const file of files) unlinkSync(file)
  }
})

test('market registry, required media, independent comparison and coverage', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1480 })
  await checkout(page)
  await button(page, 'Settings').click()
  await button(page, 'Markets').click()
  await expect(button(page, 'Rename Sweden')).toBeVisible()
  await capture(page, 'media/markets.png', page.locator('dialog.workspace-picker[open]'))
  await button(page, 'Close settings').click()
  await button(page, 'Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await library
    .getByRole('row')
    .filter({ hasText: 'shop.brew.lesson' })
    .getByRole('button', { name: /Edit market sources/ })
    .click()
  await expect(library.getByLabel('Media market')).toHaveValue('se')
  await capture(page, 'media/override.png', library)
  await page.keyboard.press('Escape')
  await button(page, 'Compare shop.brew.lesson').click()
  const pair = page.getByRole('dialog', { name: 'Compare media' })
  await pair.getByLabel('Left market').selectOption('se')
  await pair.getByLabel('Right market').selectOption('pl')
  await pair.getByLabel('Left language').selectOption('pl')
  await expect(pair.locator('video')).toHaveCount(2)
  await expect(pair).toContainText('/media/se/pl.vtt')
  await capture(page, 'media/stores.png', pair)
  await page.keyboard.press('Escape')
  await button(page, 'Media Health').click()
  const report = page.getByRole('region', { name: 'Market coverage' })
  await report.getByLabel('Coverage market').selectOption('se')
  await report.getByLabel('Coverage language').selectOption('pl')
  await expect(report).toContainText('/media/se/pl.vtt')
  await capture(page, 'media/coverage.png', report)
})
