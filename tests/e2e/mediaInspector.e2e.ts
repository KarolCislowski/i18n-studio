import { test, expect, type Page } from '@playwright/test'
import { checkAccessibility } from './accessibility'

async function start(page: Page) {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Checkout').click()
  const frame = page.frameLocator('iframe[title="Application preview"]')
  await expect(frame.getByRole('heading')).toBeVisible()
  await button('Inspect translations').click()
  const panel = page.getByRole('region', { name: 'Media inspector' })
  return { frame, panel, button }
}

test('inspects an image before its translated alt and the surrounding control @a11y', async ({
  page,
}) => {
  const { frame, panel, button } = await start(page)
  await frame.locator('body').evaluate((body) => {
    const link = document.createElement('a')
    link.href = '/never'
    link.dataset.i18nKey = 'views.checkout.title'
    link.style.cssText = 'position:fixed;top:10px;left:10px;z-index:9999'
    const image = document.createElement('img')
    image.alt = 'Coffee guide'
    image.dataset.i18nAlt = 'views.checkout.product'
    image.src = '/media/sv/espresso.png'
    image.width = 120
    link.append(image)
    body.prepend(link)
  })
  const image = frame.getByAltText('Coffee guide')
  await image.hover()
  await expect(frame.getByText('Image', { exact: true })).toBeVisible({ timeout: 2000 })
  await image.click()
  await expect(panel).toBeVisible()
  await expect(panel.getByText('/media/sv/espresso.png', { exact: true })).toBeVisible()
  await expect(button('Edit shop.brew.espresso')).toBeVisible()
  await expect(panel.getByRole('button', { name: 'Link text' })).toBeVisible()
  await checkAccessibility(page, 'Media inspector')
  await button('Edit shop.brew.espresso').press('Enter')
  await expect(page.getByLabel('Media language')).toHaveValue('sv')
  await expect(page.getByLabel('Public path or HTTPS URL')).toHaveValue('/media/sv/espresso.png')
  await page.keyboard.press('Escape')
  await panel.getByRole('button', { name: 'Alternative text' }).click()
  await expect(
    page
      .getByRole('region', { name: 'Translation inspector' })
      .getByText('views.checkout.product', { exact: true }),
  ).toBeVisible()
  await expect(panel).toBeHidden()
  await expect(frame.getByRole('heading')).toBeVisible()
})

test('explains unsupported media and CSS without navigating or guessing a key', async ({
  page,
}) => {
  const { frame, panel } = await start(page)
  await frame.locator('body').evaluate((body) => {
    const image = document.createElement('img')
    image.alt = 'Local draft'
    image.src = 'data:image/png;base64,AA=='
    image.style.cssText = 'position:fixed;top:0;left:0;width:130px;height:60px;z-index:9999'
    const box = document.createElement('div')
    box.id = 'cover'
    box.style.cssText =
      'position:fixed;top:80px;left:0;width:130px;height:60px;z-index:9999;background-image:url(/cover.png)'
    body.prepend(image, box)
  })
  await frame.getByAltText('Local draft').click()
  await expect(panel).toContainText('Unsupported media URL')
  await expect(panel).toContainText('Local draft')
  await panel.getByRole('button', { name: 'Create translation' }).click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('textbox', { name: 'Swedish translation' })).toHaveValue(
    'Local draft',
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await expect(panel.getByRole('button', { name: 'Link media' })).toHaveCount(0)
  await frame.locator('#cover').click()
  await expect(panel).toContainText('CSS background')
  await expect(panel).toContainText('/cover.png')
  await expect(panel.getByRole('button', { name: 'Link media' })).toHaveCount(0)
})

test('opens the video and captions for the clicked Compare market', async ({ page }) => {
  await page.goto('/')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  await button('Coffee shop').click()
  await page.getByLabel('Preview market', { exact: true }).selectOption('se')
  await page
    .frameLocator('iframe[title="Application preview"]')
    .getByRole('link', { name: /Duna/ })
    .click()
  await expect(
    page.frameLocator('iframe[title="Application preview"]').locator('video'),
  ).toHaveAttribute('src', '/media/se/espresso.webm')
  await expect(page.getByRole('combobox', { name: 'Preview address' })).toHaveValue('/shop/duna')
  await button('Compare languages').click()
  await page.getByLabel('Market for preview 2').selectOption('pl')
  const video = page.frameLocator('iframe[title="Preview 2"]').locator('video')
  await expect(video).toHaveAttribute('src', '/media/pl/espresso.webm')
  await button('Inspect translations').click()
  await video.click()
  const panel = page.getByRole('region', { name: 'Media inspector' })
  await expect(panel).toContainText('/media/pl/pl.vtt')
  await button('Edit shop.brew.captions').click()
  await expect(page.getByRole('combobox', { name: 'Media market', exact: true })).toHaveValue('pl')
  await expect(page.getByLabel('Media language')).toHaveValue('pl')
  await page.keyboard.press('Escape')
  await button('Edit shop.brew.lesson').click()
  await expect(page.getByRole('combobox', { name: 'Media market', exact: true })).toHaveValue('pl')
  await page.keyboard.press('Escape')
  await page.getByLabel('Market for preview 2').selectOption('se')
  await expect(panel).toBeHidden()
})

test('offers all matching keys without inferring which one owns the URL', async ({ page }) => {
  const { frame, panel } = await start(page)
  const { readFileSync, writeFileSync } = await import('node:fs')
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/media/manifest.json'
  const previous = readFileSync(path, 'utf8')
  try {
    writeFileSync(
      path,
      JSON.stringify({
        first: { type: 'audio', shared: '/song.mp3', accessibility: { transcript: 'script' } },
        second: { type: 'audio', variants: { sv: '/song.mp3' } },
        script: { type: 'document', shared: '/script.pdf' },
      }),
    )
    await frame.locator('body').evaluate((body) => {
      const player = document.createElement('audio')
      player.controls = true
      player.src = '/song.mp3'
      body.prepend(player)
    })
    await frame.locator('audio').click()
    await expect(panel).toContainText('Multiple keys')
    await expect(panel.getByRole('button', { name: 'Edit first' })).toBeVisible()
    await expect(panel.getByRole('button', { name: 'Edit second' })).toBeVisible()
    await expect(panel).toContainText('/script.pdf')
  } finally {
    writeFileSync(path, previous)
  }
})
