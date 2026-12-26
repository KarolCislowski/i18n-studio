import { expect, test } from '@playwright/test'
import { button, capture, checkout, fitTool } from './captureTools'

test('dark Studio, compact layout and handbook search', async ({ page }) => {
  await checkout(page)
  await page.getByLabel('Studio theme').selectOption('dark')
  await capture(page, 'workspace/theme.png')
  await button(page, 'Workspace layout').click()
  await page.getByLabel('Compact mode').check()
  await capture(page, 'workspace/layout.png', page.getByRole('group', { name: 'Workspace layout' }))
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Command palette' }).click()
  await page.getByLabel('Search commands').fill('? plural')
  await page.getByLabel('Search commands').blur()
  await capture(page, 'workspace/commands.png', page.getByRole('dialog'))
})

test('practice translation in Help', async ({ page }) => {
  await checkout(page)
  await page.getByRole('button', { name: /^Help/ }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByText('Try Studio').click()
  await dialog.getByRole('button', { name: 'Checkout' }).click()
  await dialog.getByLabel('Practice translation').fill('Do kasy')
  await dialog.getByLabel('Practice translation').blur()
  await fitTool(page)
  await capture(page, 'workspace/practice.png', dialog)
})

test('favorite view and key in recent activity', async ({ page }) => {
  await checkout(page)
  await page.getByRole('checkbox', { name: 'Favorite view Checkout', exact: true }).check()
  await button(page, 'ui.common.pay').click()
  await page.getByRole('checkbox', { name: 'Favorite key ui.common.pay' }).check()
  await button(page, 'Favorites and recent activity').click()
  await fitTool(page, '.activity-items')
  await capture(page, 'workspace/activity.png', page.getByRole('dialog'))
})

test('review a verified component source before replacing text', async ({ page }) => {
  const frame = await checkout(page)
  await button(page, 'Inspect translations').click()
  await frame.getByText('Free shipping', { exact: true }).click()
  await button(page, 'View source').click()
  await expect(page.getByRole('region', { name: 'Component source' })).toContainText(
    'Free shipping',
  )
  await capture(page, 'migration/source-preview.png', page.getByRole('dialog'))
})

test('review the local diagnostic report', async ({ page }) => {
  await checkout(page)
  await button(page, 'Project health').click()
  await page.getByText('Diagnostic report', { exact: true }).click()
  await capture(page, 'quality/report.png', page.locator('details.diagnostic-report'))
})

test('keeps a translation visible above the media library', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1600 })
  await checkout(page)
  await button(page, 'views.checkout.title').click()
  await expect(page.getByRole('textbox', { name: 'Translation', exact: true })).toBeVisible()
  await button(page, 'Workspace layout').click()
  await page.getByLabel('Pin inspection').check()
  await page
    .getByRole('group', { name: 'Workspace layout' })
    .getByRole('button', { name: 'Media', exact: true })
    .click()
  await page.getByLabel('Search media').fill('shop.brew.espresso')
  await expect(page.locator('.media-library canvas:visible')).toHaveCount(1)
  await page.getByLabel('Search media').blur()
  await capture(page, 'workspace/split.png', page.locator('.right-dock'))
})
