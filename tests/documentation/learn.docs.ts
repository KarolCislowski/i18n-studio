import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'
const lessons =
  'first-preview existing-app first-component shared-copy cart launch handoff production monorepo remote media'.split(
    ' ',
  )
test('links all eleven tutorials to the gallery and their detailed guides', async ({ page }) => {
  await page.goto('/learn/')
  const list = page.getByRole('list', { name: 'Tutorials' })
  await expect(list.getByRole('link')).toHaveCount(11, { timeout: 2000 })
  await checkAccessibility(page, 'tutorial list')
  await page.goto('/explore/')
  for (const slug of lessons)
    await expect(page.locator('#' + slug + ' a[href="/learn/' + slug + '/"]')).toBeVisible()
  await page.goto('/')
  await page.getByRole('link', { name: /Follow the first translation/ }).click()
  await expect(page).toHaveURL(/learn\/first-preview\/$/)
  await page.getByRole('button', { name: /Search doc/ }).click()
  await page.getByRole('searchbox').fill('Translate a shopping cart')
  await page
    .getByRole('dialog')
    .getByRole('link', { name: /Translate a shopping cart/ })
    .click()
  await expect(page).toHaveURL(/learn\/cart\/$/)
  await expect(page.locator('.rail a[aria-current="page"]')).toHaveText('Translate a shopping cart')
})
test('keeps task progress per tutorial and supports a keyboard reset', async ({ page }) => {
  await page.goto('/learn/cart/')
  const steps = page.getByRole('checkbox')
  await expect(steps.first()).toBeVisible({ timeout: 2000 })
  await steps.first().press('Space')
  await page.reload()
  await expect(steps.first()).toBeChecked()
  await page.goto('/learn/handoff/')
  await expect(steps.first()).not.toBeChecked()
  await page.goto('/learn/cart/')
  await page.getByRole('button', { name: 'Reset progress' }).press('Enter')
  await expect(steps.first()).not.toBeChecked()
  await checkAccessibility(page, 'tutorial')
})
test('plays each short lesson on demand with a text alternative on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' })
  for (const slug of lessons) {
    await page.goto('/learn/' + slug + '/')
    const video = page.locator('main video')
    await expect(video).toHaveAttribute('poster', '/lessons/' + slug + '.jpg', { timeout: 1000 })
    expect(
      await video.evaluate(async (element) => {
        const poster = new Image()
        poster.src = (element as HTMLVideoElement).poster
        await poster.decode()
        return [poster.naturalWidth, poster.naturalHeight]
      }),
    ).toEqual([1360, 900])
    await expect(video).toBeVisible({ timeout: 2000 })
    expect(
      await video.evaluate(
        (v) =>
          v instanceof HTMLVideoElement &&
          v.paused &&
          !v.autoplay &&
          v.controls &&
          v.preload === 'none',
      ),
    ).toBe(true)
    await page.getByText('Video transcript', { exact: true }).click()
    await expect(page.locator('main details[open] p')).toContainText(/.{70}/)
    expect(await page.locator('main a[href^="/docs/"]').count()).toBeGreaterThanOrEqual(3)
    expect(await page.getByRole('checkbox').count()).toBeGreaterThanOrEqual(3)
    const duration = await video.evaluate(async (el) => {
      const v = el as HTMLVideoElement
      await v.play()
      v.pause()
      return v.duration
    })
    expect(duration).toBeGreaterThan(3)
    expect(duration).toBeLessThan(60)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
  }
})

test('checks the media walkthrough and illustrated guide in both themes', async ({ page }) => {
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme })
    await page.goto('/learn/media/')
    await expect(page.locator('video')).toHaveCount(1)
    await checkAccessibility(page, 'Media tutorial ' + colorScheme)
    await page.goto('/docs/media/library/')
    await expect(page.locator('figure .art img')).toHaveCount(10)
    await checkAccessibility(page, 'Media Library ' + colorScheme)
  }
})
