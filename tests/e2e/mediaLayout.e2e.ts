import { test, expect, type Locator } from '@playwright/test'
import { mkdirSync, writeFileSync } from 'node:fs'
import { withStudio } from './withStudio'
import { checkAccessibility } from './accessibility'

const key = 'campaign.' + 'promotional'.repeat(5)
const path = '/images/' + 'campaign'.repeat(14) + '.png'
const languages = {
  en: 'English',
  pl: 'Polish',
  sv: 'Swedish',
  de: 'German',
  fr: 'French',
  es: 'Spanish',
  it: 'Italian',
  'pt-BR': 'Portuguese',
}

async function fits(library: Locator) {
  const overflow = await library
    .locator(
      '.window-content, .library-scroll, .window-bar, .media-form, .library-filters, .library-heading',
    )
    .evaluateAll((nodes) =>
      nodes
        .filter((n) => n.scrollWidth > n.clientWidth + 1)
        .map((n) => [n.className, n.clientWidth, n.scrollWidth]),
    )
  expect(overflow).toEqual([])
}
test('adapts media coverage to window width and keeps language actions visible @a11y', async ({
  page,
}) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await withStudio(
    page,
    async (cwd, manifest) => {
      mkdirSync(cwd + '/public/images', { recursive: true })
      writeFileSync(cwd + '/public' + path, 'image')
      writeFileSync(
        manifest,
        JSON.stringify({
          [key]: { type: 'image', variants: { en: path } },
          'intro.clip': { type: 'video', shared: '/intro.webm' },
        }),
      )
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      await button('Media Library').click()
      const library = page.getByRole('dialog', { name: 'Media Library' })
      const missing = button(key + ' · pt-BR · Missing Add source')
      await expect(missing).toBeVisible()
      await fits(library)
      const handle = library.locator('[data-edge="e"]')
      for (const width of [840, 620, 450, 340]) {
        const x = await library.evaluate((el) => el.getBoundingClientRect().left)
        await handle.hover()
        await page.mouse.down()
        await page.mouse.move(x + width - 4, 500, { steps: 4 })
        await page.mouse.up()
        await expect(library).toHaveCSS('width', width + 'px')
        await fits(library)
        await expect(missing.getByText('pt-BR', { exact: true })).toBeVisible()
      }
      await expect(button(key + ' · pl · From en ' + path)).toBeVisible()
      await expect(button('intro.clip · All languages /intro.webm')).toBeVisible()
      await checkAccessibility(page, 'Compact coverage dark')
      await page.getByLabel('Filter language').selectOption('pt-BR')
      await missing.press('Enter')
      await expect(page.getByLabel('Media language')).toHaveValue('pt-BR')
      await page.getByLabel('Public path or HTTPS URL').fill(path)
      await fits(library)
      await button('Maximize window').click()
      await button('Restore window').click()
      await expect(page.getByLabel('Public path or HTTPS URL')).toHaveValue(path)
      await button('Preview changes').click()
      await expect(page.getByRole('region', { name: 'Media preview' })).toBeVisible()
      await fits(library)
      await button('Review files').click()
      await expect(page.locator('.file-diff')).toContainText(key)
      await fits(library)
    },
    languages,
  )
})
test.describe('Narrow touch layout', () => {
  test.use({ hasTouch: true, viewport: { width: 360, height: 720 } })
  test('shows touch targets and switches between a source and its preview @a11y', async ({
    page,
  }) => {
    await withStudio(page, async (cwd, manifest) => {
      mkdirSync(cwd + '/public/images', { recursive: true })
      writeFileSync(cwd + '/public' + path, 'image')
      writeFileSync(cwd + '/public/new.png', 'image')
      writeFileSync(
        manifest,
        JSON.stringify({ 'home.hero': { type: 'image', variants: { en: path } } }),
      )
      await page.emulateMedia({ colorScheme: 'light' })
      await page.getByRole('button', { name: 'Media Library', exact: true }).tap()
      const library = page.getByRole('dialog', { name: 'Media Library' })
      const source = library.getByRole('button', { name: 'home.hero · en · Exact ' + path })
      await expect(source).toBeVisible()
      await fits(library)
      expect(
        await library.getByRole('button', { name: 'Add media' }).evaluate((el) => el.clientHeight),
      ).toBeGreaterThanOrEqual(44)
      await source.tap()
      await fits(library)
      await checkAccessibility(page, 'Compact source light')
      await page.getByLabel('Public path or HTTPS URL').fill('/new.png')
      await library.getByRole('button', { name: 'Preview changes' }).tap()
      await expect(library.getByRole('region', { name: 'Media preview' })).toBeVisible()
      await fits(library)
    })
  })
})

test('switches between a table and labeled cards without clearing filters', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1000 })
  await page.goto('/')
  await page.getByRole('button', { name: 'Media Library', exact: true }).click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  const search = library.getByLabel('Search media')
  await search.fill('espresso')
  const column = library.getByRole('columnheader', { name: 'sv', exact: true })
  await expect(column).toBeVisible()
  await fits(library)
  const grip = library.locator('[data-edge="e"]')
  await grip.hover()
  await page.mouse.down()
  await page.mouse.move(600, 500, { steps: 5 })
  await page.mouse.up()
  await fits(library)
  await expect(column).toBeHidden()
  await expect(
    library.getByText('sv', { exact: true }).filter({ visible: true }).first(),
  ).toBeVisible()
  await expect(library.getByText('Reload media', { exact: true })).toBeVisible({ timeout: 1500 })
  await library.getByRole('button', { name: 'Reset window' }).click()
  await expect(column).toBeVisible()
  await expect(search).toHaveValue('espresso')
})
