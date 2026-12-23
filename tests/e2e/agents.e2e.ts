import { test, expect } from '@playwright/test'
import { join } from 'node:path'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { withStudio } from './withStudio'
import { checkAccessibility } from './accessibility'

test('dismisses the project prompt and manages audited skills from Settings @a11y', async ({
  page,
}) => {
  await withStudio(page, async (root) => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    const entry = '.agents/skills/i18n-studio-audit/SKILL.md'
    const path = join(root, entry)
    const manifest = join(root, '.i18n-studio/skills-manifest.json')
    await button('Settings').click()
    await button('Dismiss agent tip').click({ timeout: 3000 })
    await page.reload()
    await button('Settings').click()
    await button('AI Agents').press('Enter')
    await expect(page.getByText('Not installed', { exact: true })).toBeVisible()
    await button('Shared packages').click()
    await expect(button('Dismiss agent tip')).toHaveCount(0)
    await button('AI Agents').click()
    await expect(page.getByText(/eight skills/i)).toBeVisible({ timeout: 2000 })
    await page.getByRole('checkbox', { name: 'Codex' }).check()
    await button('Preview installation').click()
    await expect(
      page.getByText('.agents/skills/i18n-studio-review/SKILL.md', { exact: true }),
    ).toBeVisible()
    await page.getByText(entry, { exact: true }).click()
    await expect(page.getByRole('dialog').locator('ins').first()).toContainText('i18n-studio-audit')
    expect(existsSync(path)).toBe(false)
    await page.setViewportSize({ width: 360, height: 720 })
    await checkAccessibility(page, 'Agent file review')
    expect(await page.getByRole('dialog').evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
      true,
    )
    await button('Apply skill changes').click()
    await expect(button('Remove Codex')).toBeVisible()
    const original = readFileSync(path, 'utf8')
    const data = JSON.parse(readFileSync(manifest, 'utf8'))
    writeFileSync(manifest, JSON.stringify({ ...data, bundleVersion: '0.1.0' }))
    await button('Refresh agents').click()
    await expect(page.getByText('0.1.0', { exact: true })).toBeVisible()
    await button('Preview update').click()
    await button('Apply skill changes').click()
    await expect(page.getByText('0.1.0', { exact: true })).toHaveCount(0)
    await button('Remove Codex').click()
    await expect(button('Apply skill changes')).toBeVisible()
    writeFileSync(path, 'local')
    await button('Apply skill changes').click()
    await expect(page.getByText(/Locally modified/).first()).toBeVisible()
    expect(readFileSync(path, 'utf8')).toBe('local')
    writeFileSync(path, original)
    await page.emulateMedia({ colorScheme: 'light' })
    await button('Refresh agents').click()
    await expect(page.getByText(/Locally modified/)).toHaveCount(0)
    await button('Remove Codex').click()
    await button('Apply skill changes').click()
    await expect(page.getByText('Not installed', { exact: true })).toBeVisible()
    expect(existsSync(path)).toBe(false)
    await button('Preview undo').click()
    await button('Apply skill changes').click()
    await expect(button('Remove Codex')).toBeVisible()
    expect(readFileSync(path, 'utf8')).toBe(original)
    await page.keyboard.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
  })
})
