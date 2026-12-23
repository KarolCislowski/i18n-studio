import { expect, test } from '@playwright/test'
import { copyFileSync, unlinkSync } from 'node:fs'
import { button, capture, checkout } from './captureTools'
import { root } from './demoFiles'

test('media library, comparison and suggested groups', async ({ page }) => {
  await checkout(page)
  await button(page, 'Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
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
