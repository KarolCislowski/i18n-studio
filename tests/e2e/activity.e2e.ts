import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('pins views and keys, restores the configured session and clears recent activity separately @a11y', async ({
  page,
  context,
}) => {
  await page.goto('/')
  const pin = page.getByRole('checkbox', { name: 'Favorite view Empty cart' })
  await expect(pin).toBeVisible({ timeout: 2500 })
  await pin.check()
  const key = page.getByRole('button', { name: 'ui.common.pay', exact: true })
  await key.click()
  await page.getByRole('checkbox', { name: 'Favorite key ui.common.pay' }).check()
  const language = page.getByRole('combobox', { name: 'Preview language' })
  await language.selectOption('pl')
  await expect(language).toHaveValue('pl')
  await page.getByRole('button', { name: 'Empty cart', exact: true }).click()
  const address = page.getByRole('combobox', { name: 'Preview address' })
  await expect(address).toHaveValue('/checkout?cart=empty')
  await context.clearCookies()
  await page.reload()
  await expect(address).toHaveValue('/checkout?cart=empty')
  await expect(language).toHaveValue('pl')
  await expect(pin).toBeChecked()
  const open = page.getByRole('button', { name: 'Favorites and recent activity' })
  await open.click()
  const dialog = page.getByRole('dialog', { name: 'Favorites and recent activity' })
  const favorites = dialog.getByRole('region', { name: 'Favorites' })
  await expect(favorites).toContainText('Empty cart')
  await expect(favorites).toContainText('ui.common.pay')
  await expect(dialog.getByRole('region', { name: 'Recent keys' })).toContainText('ui.common.pay')
  await expect(dialog.getByRole('region', { name: 'Recent views' })).toContainText('Empty cart')
  await checkAccessibility(page, 'Activity')
  await dialog.getByRole('button', { name: 'Clear recent activity' }).click()
  await expect(dialog.getByText('No recent activity')).toBeVisible()
  await favorites.getByRole('button', { name: 'ui.common.pay', exact: true }).click()
  await expect(page.getByRole('region', { name: 'Translation inspector' })).toContainText(
    'ui.common.pay',
  )
  await pin.uncheck()
  await page.reload()
  await expect(pin).not.toBeChecked()
  await expect(address).toHaveValue('/checkout')
})

test('never saves preview URLs or restores arbitrary addresses', async ({ page }) => {
  await page.goto('/')
  const address = page.getByRole('combobox', { name: 'Preview address' })
  await page.getByRole('button', { name: 'Empty cart', exact: true }).click()
  await expect(address).toHaveValue('/checkout?cart=empty')
  await address.fill('/checkout?token=private-value#private-anchor')
  await address.press('Enter')
  await expect(address).toHaveValue(/private-value/)
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  const storage = await page.evaluate(() => JSON.stringify(localStorage))
  expect(storage).not.toMatch(/checkout|cart=empty|private-value|private-anchor/)
  await page.reload()
  await expect(address).toHaveValue('/checkout?cart=empty')
})

test('drops removed items and invalid language preferences without losing valid pins', async ({
  page,
}) => {
  await page.goto('/')
  const pin = page.getByRole('checkbox', { name: 'Favorite view Empty cart' })
  await pin.check()
  await page.evaluate(() => {
    const key = Object.keys(localStorage).find((name) => name.startsWith('i18n-studio.activity.'))!
    const saved = JSON.parse(localStorage.getItem(key)!)
    saved.pins.push('key:obsolete', 'view:removed')
    saved.recentKeys = ['key:obsolete']
    saved.recentViews = ['view:removed']
    saved.language = 'unknown'
    localStorage.setItem(key, JSON.stringify(saved))
  })
  await page.reload()
  await expect(pin).toBeChecked()
  await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
  await expect
    .poll(() => page.evaluate(() => JSON.stringify(localStorage)))
    .not.toMatch(/obsolete|removed|unknown/)
  await page.getByRole('button', { name: 'Toggle catalog' }).click()
  await page.getByRole('button', { name: 'Command palette' }).click()
  const search = page.getByRole('combobox', { name: 'Search commands' })
  await search.fill('favorites')
  await search.press('Enter')
  await page
    .getByRole('region', { name: 'Favorites', exact: true })
    .getByRole('button', { name: /Empty cart/ })
    .click()
  await expect(page.getByRole('combobox', { name: 'Preview address' })).toHaveValue(
    '/checkout?cart=empty',
  )
})

test('keeps favorites usable without browser storage', async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw Error('Blocked')
      },
    }),
  )
  await page.goto('/')
  const pin = page.getByRole('checkbox', { name: 'Favorite view Checkout' })
  await pin.focus()
  await pin.press('Space')
  await expect(pin).toBeChecked()
  await page.getByRole('button', { name: 'Favorites and recent activity' }).click()
  await expect(page.getByRole('region', { name: 'Favorites', exact: true })).toContainText(
    'Checkout',
  )
})
