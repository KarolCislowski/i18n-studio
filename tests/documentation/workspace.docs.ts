import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

const articles = [
  'workspace/tour',
  'workspace/routes',
  'workspace/preview',
  'workspace/inspect',
  'workspace/compare',
  'workspace/regional',
  'workspace/formats',
  'media/library',
  'agents/review',
  'translations/explorer',
  'translations/create',
  'translations/edit',
  'translations/memory',
  'translations/context',
  'translations/conflicts',
  'translations/history',
  'translations/files',
]
test('follows the workspace and editing guides from the first preview', async ({ page }) => {
  await page.goto('/docs/workspace/tour/')
  for (const [index, slug] of articles.entries()) {
    if (index) await page.locator('main a.next').click()
    await expect(page).toHaveURL(new RegExp('/docs/' + slug + '/$'))
    await expect(page.locator('main section').nth(2)).toBeAttached()
    await expect(page.locator('main figcaption').first()).toBeVisible()
  }
  await checkAccessibility(page, 'file history')
})
test('opens the editing examples on a narrow dark screen', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 })
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const slug of articles) {
    await page.goto('/docs/' + slug + '/')
    const images = page.locator('main figure')
    if (['workspace/preview', 'workspace/inspect', 'translations/create'].includes(slug))
      await expect(images).toHaveCount(2)
    await expect(images.first()).toBeAttached()
    for (const figure of await images.all()) {
      const picture = figure.locator('.art img')
      await picture.scrollIntoViewIfNeeded()
      await expect(picture).toHaveAttribute('alt', /.+/)
      await expect
        .poll(() =>
          picture.evaluate(
            (i) => i instanceof HTMLImageElement && i.naturalWidth > 0 && i.width <= 320,
          ),
        )
        .toBe(true)
      await figure.getByRole('button', { name: 'Enlarge screenshot' }).click()
      await expect(page.getByRole('dialog')).toBeVisible()
      await page.keyboard.press('Escape')
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBe(320)
  }
})
test('connects the label example to attribute selection and recovery', async ({ page }) => {
  await page.goto('/docs/workspace/inspect/')
  await expect(page.locator('#attribute')).toContainText('views.checkout.discountHint')
  await expect(page.locator('#attribute img').first()).toHaveAttribute(
    'src',
    '/screenshots/workspace/attribute.png',
  )
  await page.goto('/docs/translations/history/')
  await expect(page.locator('main')).toContainText('Restore as draft')
  await expect(page.locator('main')).toContainText('Undo save')
})
test('keeps the active editing article visible in a long navigation list', async ({ page }) => {
  await page.goto('/docs/translations/history/')
  const current = page
    .getByRole('navigation', { name: 'Documentation' })
    .getByRole('link', { name: 'Recover a saved translation' })
  await expect(current).toBeInViewport()
  expect(await page.evaluate(() => window.scrollY)).toBe(0)
  await page.setViewportSize({ width: 375, height: 720 })
  await page.getByRole('button', { name: 'Open navigation' }).click()
  await expect(current).toBeInViewport()
})

test('illustrates the workspace and local diagnostic report', async ({ page }) => {
  for (const [guide, images] of [
    ['workspace/tour', ['theme', 'layout', 'split', 'commands', 'practice']],
    ['quality/health', ['report']],
    ['migration/detect', ['source-preview']],
    ['workspace/routes', ['activity']],
  ] as const) {
    await page.goto('/docs/' + guide + '/')
    for (const image of images)
      await expect(page.locator('main img[src$="/' + image + '.png"]').first()).toBeAttached({
        timeout: 1500,
      })
  }
})
