import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'
const articles = [
  ...'scan detect replace exclude repeated bindings labels usage move merge split'
    .split(' ')
    .map((slug) => 'migration/' + slug),
  ...'variables numbers samples plurals choices rich-text icu'
    .split(' ')
    .map((slug) => 'messages/' + slug),
]
test('connects migration and message guides with illustrated steps', async ({ page }) => {
  await page.goto('/docs/migration/scan/')
  for (const [index, article] of articles.entries()) {
    if (index) await page.locator('main a.next').click()
    await expect(page).toHaveURL(new RegExp('/docs/' + article + '/$'))
    await expect(page.locator('main section').nth(2)).toBeAttached()
    await expect(page.locator('main figcaption').first()).toBeVisible()
  }
  await checkAccessibility(page, 'ICU guide')
})
test('keeps migration previews and ICU editors readable on a phone', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.emulateMedia({ colorScheme: 'dark' })
  for (const slug of articles) {
    await page.goto('/docs/' + slug + '/')
    const figures = page.locator('main figure')
    await expect(figures.first()).toBeVisible()
    if (slug === 'messages/choices') await expect(figures).toHaveCount(2)
    for (const figure of await figures.all()) {
      const picture = figure.locator('.art img')
      await picture.scrollIntoViewIfNeeded()
      await expect(picture).toHaveAttribute('alt', /.{20,}/)
      await expect
        .poll(() =>
          picture.evaluate(
            (i) =>
              i instanceof HTMLImageElement &&
              i.naturalWidth === Number(i.getAttribute('width')) &&
              i.naturalHeight === Number(i.getAttribute('height')),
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
test('shows real expressions and explains translator selection and plural samples', async ({
  page,
}) => {
  await page.goto('/docs/migration/replace/')
  await expect(page.locator('main')).toContainText('getTranslations')
  await expect(page.locator('main')).toContainText('useTranslations')
  await page.goto('/docs/migration/labels/')
  await expect(page.locator('main pre').first()).toContainText('getHeroJobCount(jobFilters)')
  await page.goto('/docs/messages/icu/')
  await expect(page.locator('main pre').first()).toContainText('few {# produkty}')
})
