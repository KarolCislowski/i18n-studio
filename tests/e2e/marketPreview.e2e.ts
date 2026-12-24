import { test, expect } from '@playwright/test'
import { checkAccessibility } from './accessibility'

test('keeps shop market, captions and language independent across navigation and Compare', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  const select = (name: string) => page.getByRole('combobox', { name, exact: true })
  const frame = (name: string) => page.frameLocator('iframe[title="' + name + '"]')
  const shop = frame('Application preview')
  await button('Coffee shop').click()
  const market = select('Preview market')
  await expect(market).toBeVisible({ timeout: 4000 })
  await market.press('Home')
  await market.press('ArrowDown')
  await expect(market).toHaveValue('se')
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(shop.locator('video')).toHaveAttribute('src', '/media/se/espresso.webm')
  await expect(shop.locator('track')).toHaveAttribute('src', '/media/se/sv.vtt')
  await expect
    .poll(() => shop.locator('video').evaluate((video) => (video as HTMLVideoElement).videoWidth))
    .toBe(800)
  await expect
    .poll(() =>
      shop.locator('track').evaluate((track) => (track as HTMLTrackElement).track.cues?.length),
    )
    .toBe(2)
  await expect(select('Preview address')).toHaveValue('/shop/duna')
  await checkAccessibility(page, 'Shop preview with a selected market')
  await select('Preview language').selectOption('pl')
  await expect(shop.locator('track')).toHaveAttribute('src', '/media/se/pl.vtt')
  await expect(market).toHaveValue('se')
  await button('Compare languages').click()
  await expect(select('Market for preview 1')).toHaveValue('se')
  await select('Language for preview 2').selectOption('pl')
  await select('Market for preview 2').selectOption('pl')
  await expect(frame('Preview 2').locator('track')).toHaveAttribute('src', '/media/pl/pl.vtt')
  await expect(frame('Preview 1').locator('track')).toHaveAttribute('src', '/media/se/pl.vtt')
  await checkAccessibility(page, 'Compare shop markets')
  await select('Language for preview 1').selectOption('sv')
  await expect(frame('Preview 1').locator('track')).toHaveAttribute('src', '/media/se/sv.vtt')
  await expect(frame('Preview 2').locator('video')).toHaveAttribute(
    'src',
    '/media/pl/espresso.webm',
  )
  await button('Compare languages').click()
  await expect(shop.locator('track')).toHaveAttribute('src', '/media/se/pl.vtt')
  await page.reload()
  await expect(market).toHaveValue('')
  await button('Coffee shop').click()
  await shop.getByRole('link', { name: /Duna/ }).click()
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  await expect(shop.locator('video')).toHaveCount(0)
})
test('compares media in the same language with linked resources and scope explanations @a11y', async ({
  page,
}) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Media Library').click()
  await expect(button('Compare shop.brew.lesson')).toBeVisible({ timeout: 4000 })
  await button('Compare shop.brew.lesson').click()
  const dialog = page.getByRole('dialog', { name: 'Compare media' })
  await expect(dialog).toContainText('Market required')
  await dialog.getByLabel('Left market').selectOption('se')
  await dialog.getByLabel('Right market').selectOption('pl')
  await dialog.getByLabel('Left language').selectOption('pl')
  await dialog.getByLabel('Right language').selectOption('pl')
  await expect(dialog).toContainText('Captions · pl · /media/se/pl.vtt')
  await expect(dialog).toContainText('Captions · pl · /media/pl/pl.vtt')
  await checkAccessibility(page, 'Compare market sources')
  await page.setViewportSize({ width: 375, height: 790 })
  await page.emulateMedia({ colorScheme: 'light' })
  await expect.poll(() => dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await checkAccessibility(page, 'Compare market sources on mobile')
})
