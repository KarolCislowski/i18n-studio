import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'

test('walks through installation, upgrade and the entire setup wizard', async ({ page }) => {
  await page.goto('/docs/start/install/')
  await expect(page.getByRole('main')).toContainText('Node.js 24')
  for (const slug of [
    'start/upgrade',
    'start/first-run',
    ...'detect existing dependencies selection presets switcher addresses prefixes navigation proxy review views launch recovery'
      .split(' ')
      .map((name) => 'setup/' + name),
  ]) {
    const next = page.getByRole('main').getByRole('link', { name: /^Next / })
    await expect(next).toHaveAttribute('href', '/docs/' + slug + '/')
    await next.click()
    await expect(page).toHaveURL(new RegExp('/docs/' + slug + '/$'))
    await expect(page.locator('main section')).toHaveCount(
      (await page.locator('.outline a[href^="#"]').count()) - 1,
    )
    await expect(page.locator('main section').nth(2)).toBeAttached()
  }
  await checkAccessibility(page, 'recovery')
})

test('opens the actual setup screenshots on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const slug of [
    'start/first-run',
    'setup/detect',
    'setup/existing',
    'setup/presets',
    'setup/switcher',
    'setup/addresses',
    'setup/prefixes',
    'setup/navigation',
    'setup/proxy',
    'setup/selection',
    'setup/dependencies',
    'setup/views',
    'setup/review',
    'setup/recovery',
    'setup/launch',
  ]) {
    await page.goto('/docs/' + slug + '/')
    const shot = page.locator('main figure img').first()
    await expect(shot).toHaveAttribute('src', /^\/screenshots\/setup\//)
    await expect(shot).toHaveAttribute('alt', /.+/)
    await shot.scrollIntoViewIfNeeded()
    await expect
      .poll(() => shot.evaluate((img) => (img as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0)
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
    await page.getByRole('button', { name: 'Enlarge screenshot' }).click()
    await expect(page.getByRole('dialog')).toBeVisible()
    await page.keyboard.press('Escape')
  }
  await checkAccessibility(page, 'mobile launch')
})
test('shows local package syntax and metadata code in context', async ({ page }) => {
  await page.goto('/docs/start/install/')
  await expect(page.locator('#archive pre')).toContainText('dev-i18n-studio@file:')
  await page.goto('/docs/setup/navigation/')
  await expect(page.locator('#metadata pre')).toContainText("getAlternates(locale, '/products/'")
})
test('takes new users from installation to the shop and existing apps from Explore to the review', async ({
  page,
}) => {
  await page.goto('/docs/start/install/')
  await expect(page.locator('#launch a')).toHaveAttribute('href', '/docs/start/first-run/')
  await page.goto('/explore/')
  await expect(page.locator('#existing-app a[href^="/docs/"]')).toHaveAttribute(
    'href',
    '/docs/setup/review/',
  )
  await expect(page.locator('#existing-app img')).toHaveAttribute(
    'src',
    '/screenshots/setup/review.png',
  )
})
