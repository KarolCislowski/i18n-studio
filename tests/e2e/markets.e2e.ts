import { test, expect } from '@playwright/test'
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { withStudio } from './withStudio'
import { checkAccessibility } from './accessibility'

test('reviews project markets and edits market-only media @a11y', async ({ page }) => {
  await withStudio(page, async (cwd, manifest) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Settings').click()
    await expect(button('Markets')).toBeVisible({ timeout: 3000 })
    await button('Markets').press('Enter')
    await expect(page.getByText('dev-i18n-studio media upgrade', { exact: true })).toBeVisible()
    for (const file of ['client.ts', 'server.ts', 'resolveMedia.ts'])
      copyFileSync(
        join('apps/playground-next/src/shared/i18n/media', file),
        join(cwd, 'messages/media', file),
      )
    writeFileSync(join(cwd, 'messages/media/markets.json'), '[]')
    await button('Reload markets').click()
    await page.getByLabel('Market ID').fill('se')
    await page.getByLabel('Display name').fill('Sweden')
    const save = async () => {
      await button('Preview changes').click()
      await button('Apply changes').click()
    }
    await save()
    await button('Rename Sweden').click()
    await page.getByLabel('Display name').fill('Sverige')
    await save()
    await expect(button('Rename Sverige')).toBeVisible()
    await checkAccessibility(page, 'Market settings')
    await button('Close settings').click()
    await button('Media Library').click()
    await button('Add media').click()
    await page.getByLabel('Media key').fill('banner')
    await page.getByLabel('Media market').selectOption('se')
    await page.getByLabel('Public path or HTTPS URL').fill('https://example.org/se.png')
    await page.emulateMedia({ colorScheme: 'light' })
    await page.setViewportSize({ width: 375, height: 812 })
    await checkAccessibility(page, 'Market editor mobile')
    await save()
    await expect(page.getByText('Markets · se')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8')).banner).toMatchObject({
      marketRequired: true,
      markets: { se: { shared: 'https://example.org/se.png' } },
    })
    await page.locator('.asset-cell').first().click()
    await expect(page.getByLabel('Media market')).toHaveValue('se', { timeout: 2000 })
    await page.getByLabel('Media language').selectOption('pl')
    await page.getByLabel('Public path or HTTPS URL').fill('https://example.org/pl.png')
    await save()
    await expect(page.getByText('Markets · se')).toBeVisible()
    expect(JSON.parse(readFileSync(manifest, 'utf8')).banner.markets.se.variants).toMatchObject({
      pl: 'https://example.org/pl.png',
      en: 'https://example.org/se.png',
    })
    await page.keyboard.press('Escape')
    await button('Settings').click()
    await button('Markets').click()
    await expect(button('Remove Sverige')).toBeDisabled()
  })
})
test('explains global fallback when an override or its requested language is absent', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    for (const file of ['client.ts', 'server.ts', 'resolveMedia.ts', 'markets.json'])
      copyFileSync(
        join('apps/playground-next/src/shared/i18n/media', file),
        join(cwd, 'messages/media', file),
      )
    writeFileSync(
      manifest,
      JSON.stringify({
        guide: {
          type: 'image',
          shared: '/global.png',
          markets: { se: { variants: { sv: '/se.png' } } },
        },
      }),
    )
    await page.getByRole('button', { name: 'Media Library', exact: true }).click()
    await page.getByRole('button', { name: 'Compare guide' }).click()
    const dialog = page.getByRole('dialog', { name: 'Compare media' })
    await dialog.getByLabel('Left language').selectOption('en')
    await dialog.getByLabel('Left market').selectOption('se')
    await dialog.getByLabel('Right market').selectOption('pl')
    await expect(dialog).toContainText('Global · no matching language in se')
    await expect(dialog).toContainText('Global · no override for pl')
    await expect(dialog.getByText('/global.png', { exact: true })).toHaveCount(2)
  })
})

test('reviews market language coverage and scoped links, then rejects stale scans @a11y', async ({
  page,
}) => {
  await withStudio(page, async (cwd, manifest) => {
    for (const file of ['client.ts', 'server.ts', 'resolveMedia.ts', 'markets.json'])
      copyFileSync(
        join('apps/playground-next/src/shared/i18n/media', file),
        join(cwd, 'messages/media', file),
      )
    writeFileSync(
      manifest,
      JSON.stringify({
        film: {
          type: 'video',
          marketRequired: true,
          markets: { se: { shared: '/film.webm' } },
          accessibility: { captions: 'cc' },
        },
        cc: { type: 'subtitles', variants: { en: '/cc.vtt' } },
        cover: {
          type: 'image',
          shared: '/world.png',
          markets: { pl: { variants: { pl: '/pl.png' } } },
        },
      }),
    )
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Media Library').click()
    await button('Media Health').click()
    const health = page.getByRole('dialog', { name: 'Media Health' })
    const coverage = health.getByRole('region', { name: 'Market coverage' })
    await expect(coverage).toBeVisible({ timeout: 4000 })
    await expect(coverage).toContainText('1 market-only key excluded')
    await health.getByLabel('Coverage market').press('ArrowDown')
    await health.getByLabel('Coverage language').selectOption('pl')
    await expect(coverage).toContainText('Language fallback · 1')
    await expect(coverage).toContainText('Global fallback · 1')
    await expect(coverage).toContainText('Missing captions · cc')
    const links = button('Missing links · 1')
    await links.click()
    await expect(coverage.getByText('film', { exact: true })).toBeVisible()
    await expect(coverage.getByText('cover', { exact: true })).toHaveCount(0)
    await button('Scan again').click()
    await expect(health.getByLabel('Coverage market')).toHaveValue('se', { timeout: 2000 })
    await expect(health.getByLabel('Coverage language')).toHaveValue('pl')
    await expect(links).toHaveAttribute('aria-pressed', 'true')
    await checkAccessibility(page, 'Market coverage dark')
    await page.setViewportSize({ width: 375, height: 780 })
    await page.emulateMedia({ colorScheme: 'light' })
    await health.getByLabel('Coverage market').selectOption('pl')
    await expect(coverage).toContainText('Missing · 1')
    await expect(coverage).toContainText('Market required')
    await expect.poll(() => health.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await checkAccessibility(page, 'Market coverage mobile light')
    writeFileSync(join(cwd, 'messages/media/markets.json'), '[]')
    await button('Scan again').click()
    await expect(health.getByRole('alert')).toContainText('Reload')
    await expect(coverage).toHaveCount(0)
  })
})
