import { test, expect } from '@playwright/test'
import { copyFileSync, readFileSync } from 'node:fs'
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
    for (const file of ['client.ts', 'server.ts', 'resolveMedia.ts', 'markets.json'])
      copyFileSync(
        join('apps/playground-next/src/shared/i18n/media', file),
        join(cwd, 'messages/media', file),
      )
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
