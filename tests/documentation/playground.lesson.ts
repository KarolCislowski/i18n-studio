import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { button, checkout, open, panel } from './captureTools'
import { isolated, root } from './demoFiles'
import { record, pause } from './recordLesson'
const sv = root + 'src/shared/i18n/sv.json'
const pl = root + 'src/shared/i18n/pl.json'
const metadata = root + 'i18n-studio.metadata.json'
test('first-preview', async ({ page }) => {
  await isolated([sv, metadata], async () => {
    const frame = await open(page, 'Product details')
    const add = frame.getByRole('button', { name: 'Lägg i varukorgen' })
    await expect(add).toBeVisible()
    const original = readFileSync(sv, 'utf8')
    await record(page, 'first-preview', async () => {
      await button(page, 'Inspect translations').click()
      await pause()
      await add.click()
      const input = panel(page).getByRole('textbox', { name: 'Translation', exact: true })
      await expect(input).toHaveValue('Lägg i varukorgen')
      await pause()
      await input.fill('Lägg i korgen')
      await pause()
      await button(page, 'Save changes').click()
      await expect(frame.getByRole('button', { name: 'Lägg i korgen' })).toBeVisible()
      await pause()
      await pause()
      await button(page, 'Undo save').click()
      await expect(add).toBeVisible()
      expect(readFileSync(sv, 'utf8')).toBe(original)
    })
  })
})
test('cart', async ({ page }) => {
  const frame = await checkout(page)
  const before = [sv, pl].map((path) => readFileSync(path, 'utf8'))
  await record(page, 'cart', async () => {
    await button(page, 'views.checkout.itemCount').click()
    await pause()
    await panel(page).getByLabel('Editing language').selectOption('pl')
    await pause()
    await panel(page).getByRole('spinbutton', { name: 'Preview count' }).fill('22')
    await expect(panel(page)).toContainText('22 produkty')
    await pause()
    await panel(page).getByLabel('Editing language').selectOption('sv')
    await button(page, 'views.checkout.price').click()
    await pause()
    await panel(page).getByLabel('Sample for amount').fill('13.5')
    await panel(page).getByLabel('Sample for currency').fill('EUR')
    await pause()
    await button(page, 'Show in app').click()
    await expect(frame.getByText('13,5 EUR', { exact: true })).toBeVisible()
    await pause()
    await button(page, 'Reset preview').click()
    await expect(frame.getByText('99 SEK', { exact: true })).toBeVisible()
    expect([sv, pl].map((path) => readFileSync(path, 'utf8'))).toEqual(before)
  })
})
test('handoff', async ({ page }) => {
  await isolated([sv, pl, metadata], async () => {
    await checkout(page)
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await button(page, 'Translation table').click()
    await button(page, 'Track source changes').click()
    await button(page, 'Save baseline').click()
    await expect(table.getByRole('status')).toContainText('Source baseline saved')
    await table.getByLabel('Namespace').selectOption('ui')
    await table.getByLabel('Review language').selectOption('pl')
    await record(page, 'handoff', async () => {
      await button(page, 'Import & export').click()
      const dialog = page.getByRole('dialog', { name: 'Import & export' })
      await dialog.getByLabel('Export format').selectOption('json')
      await pause()
      const download = page.waitForEvent('download')
      await button(page, 'Download').click()
      const data = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
      data.ui.checkout.pay = 'Kup teraz'
      data.ui.new = 'Nowy'
      await pause()
      await dialog.getByLabel('Translation file').setInputFiles({
        name: 'ui-pl.json',
        mimeType: 'application/json',
        buffer: Buffer.from(JSON.stringify(data)),
      })
      await dialog.getByLabel('Missing only').uncheck()
      await pause()
      await button(page, 'Review import').click()
      await expect(dialog.getByLabel('Import ui.checkout.pay')).not.toBeChecked()
      await pause()
      await pause()
      await button(page, 'Apply 1 change').click()
      await expect(table.getByRole('status')).toContainText('Imported 1')
      expect(JSON.parse(readFileSync(pl, 'utf8')).ui.checkout.pay).toBe('Zapłać')
    })
    await page.keyboard.press('Escape')
    const messages = JSON.parse(readFileSync(sv, 'utf8'))
    messages.ui.checkout.pay = 'Betala nu'
    writeFileSync(sv, JSON.stringify(messages))
    await button(page, 'Translation table').click()
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Source changed')
    await table.getByText('Source changed · sv', { exact: true }).click()
    await expect(table.locator('ins')).toContainText('nu')
  })
})
test('production', async ({ page }) => {
  const baseline = root + 'baseline.json'
  const probe = root + 'src/Notice.tsx'
  await isolated([sv, pl, metadata, baseline, probe], async () => {
    const swedish = JSON.parse(readFileSync(sv, 'utf8'))
    swedish.notice = 'Stängt'
    writeFileSync(sv, JSON.stringify(swedish))
    const frame = await checkout(page)
    await button(page, 'Mobile preview').click()
    const mode = page.getByRole('combobox', { name: 'Pseudolocalization' })
    await record(page, 'production', async () => {
      await mode.selectOption('expand')
      await expect(frame.getByRole('heading')).toHaveText(/.{16,}/)
      await pause()
      await pause()
      await mode.selectOption('rtl')
      await expect(frame.getByRole('main')).toHaveCSS('direction', 'rtl')
      await pause()
      await pause()
      await mode.selectOption('off')
      await expect(frame.getByRole('main')).toHaveCSS('direction', 'ltr')
      await pause()
      await button(page, 'Project health').click()
      await expect(page.getByRole('region', { name: 'Migration progress' })).toBeVisible()
    })
    await page.keyboard.press('Escape')
    await button(page, 'Translation table').click()
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Missing')
    await table.getByRole('button', { name: 'Edit notice in pl' }).click()
    await page.getByLabel('Polish translation').fill('Zamknięte')
    await button(page, 'Create').click()
    await expect.poll(() => JSON.parse(readFileSync(pl, 'utf8')).notice).toBe('Zamknięte')
    const check = (flag: string) =>
      spawnSync(
        process.execPath,
        [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'check', flag, 'baseline.json'],
        { cwd: root, encoding: 'utf8' },
      )
    const saved = check('--write-baseline')
    expect(saved.status, saved.stderr).toBe(0)
    writeFileSync(probe, 'export function Notice(){return <p>Closed today</p>}')
    const result = check('--baseline')
    expect(result.status, result.stderr).toBe(1)
    expect(result.stdout).toContain('Closed today')
  })
})

test('media variants', async ({ page }) => {
  const frame = await open(page, 'Coffee shop')
  await frame.getByRole('link', { name: /Duna/ }).click()
  const guide = frame.locator('details img')
  await expect(guide).toHaveAttribute('src', '/media/sv/espresso.png')
  await guide.scrollIntoViewIfNeeded()
  await record(page, 'media', async () => {
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
    await expect(guide).toHaveAttribute('src', '/media/pl/espresso.png')
    await guide.scrollIntoViewIfNeeded()
    await pause()
    await button(page, 'Media Library').click()
    await expect(button(page, 'Compare shop.brew.espresso')).toBeVisible()
    await pause()
    await button(page, 'Compare shop.brew.espresso').click()
    await expect(
      page.getByRole('dialog', { name: 'Compare media' }).locator('canvas:visible'),
    ).toHaveCount(2)
  })
})
