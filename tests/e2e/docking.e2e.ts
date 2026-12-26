import { expect, test } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('keeps the media draft across docking, tab changes and detaching', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Media Library').click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await button('Add media').click()
  const key = library.getByLabel('Media key', { exact: true })
  await key.fill('draft.hero')
  const bounds = await library.boundingBox()
  await button('Dock Media Library').click()
  const media = page.getByRole('tab', { name: 'Media Library' })
  await expect(media).toBeFocused()
  await media.press('ArrowLeft')
  await expect(key).toBeHidden()
  await page.getByRole('tab', { name: 'Inspector' }).press('ArrowRight')
  await expect(key).toHaveValue('draft.hero')
  await media.press('Control+Shift+ArrowLeft')
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await expect(media).toBeFocused()
  await checkAccessibility(page, 'Docked form')
  await button('Detach Media Library').click()
  await expect(key).toHaveValue('draft.hero')
  expect(await library.boundingBox()).toEqual(bounds)
})

test('drops at the right edge and restores tab placement after reload', async ({ page }) => {
  await page.goto('/')
  await page.getByRole('button', { name: 'Media Library', exact: true }).click()
  await page.getByRole('heading', { name: 'Media Library' }).hover()
  await page.mouse.down()
  await page.mouse.move((await page.evaluate(() => innerWidth)) - 8, 230, { steps: 6 })
  await expect(page.getByText('Release to dock')).toBeVisible()
  await page.mouse.up()
  const media = page.getByRole('tab', { name: 'Media Library' })
  await media.dragTo(page.getByRole('tab', { name: 'Inspector' }))
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await page.reload()
  await expect(page.getByRole('tab').first()).toHaveAccessibleName('Media Library')
  await expect(media).toHaveAttribute('aria-selected', 'true')
  await page.getByRole('button', { name: 'Close media library' }).click()
  await expect(media).toHaveCount(0)
})

test('reveals inspection from a collapsed dock without discarding the filter when storage is denied', async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, 'localStorage', {
      get() {
        throw new Error('Blocked')
      },
    }),
  )
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Checkout').click()
  const preview = page.frameLocator('iframe[title="Application preview"]')
  const pay = preview.getByRole('button', { name: 'Betala', exact: true }).first()
  await expect(pay).toBeVisible()
  await button('Media Library').click()
  await button('Dock Media Library').click()
  const search = page.getByLabel('Search media')
  await search.fill('espresso')
  await button('Toggle inspector').click()
  await expect(search).toBeHidden()
  await button('Inspect translations').click()
  await pay.click()
  await expect(page.getByRole('tabpanel', { name: 'Inspector' })).toContainText('ui.checkout.pay')
  await button('Media Library').click()
  await expect(search).toHaveValue('espresso')
  await page.setViewportSize({ width: 360, height: 740 })
  const panel = page.getByRole('tabpanel', { name: 'Media Library' })
  await expect(panel).toBeVisible()
  expect(await panel.evaluate((el) => el.clientWidth > 0 && el.clientWidth >= el.scrollWidth)).toBe(
    true,
  )
})
