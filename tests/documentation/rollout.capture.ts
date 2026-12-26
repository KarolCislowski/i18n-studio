import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { button, checkout, capture, panel, fitTool } from './captureTools'
import { isolated, root } from './demoFiles'
const sv = root + 'src/shared/i18n/sv.json'
const pl = root + 'src/shared/i18n/pl.json'
const metadata = root + 'i18n-studio.metadata.json'
test('source comparison and review', async ({ page }) => {
  await isolated([sv, metadata], async () => {
    await checkout(page)
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await button(page, 'Translation table').click()
    await button(page, 'Track source changes').click()
    await button(page, 'Save baseline').click()
    await expect(table.getByRole('status')).toContainText('Source baseline saved')
    await button(page, 'Close translation table').click()
    await expect(table).toBeHidden()
    const messages = JSON.parse(readFileSync(sv, 'utf8'))
    messages.ui.checkout.pay = 'Betala nu'
    writeFileSync(sv, JSON.stringify(messages))
    await button(page, 'Translation table').click()
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Source changed')
    await table.getByText('Source changed · sv', { exact: true }).click()
    await expect(table.locator('ins')).toContainText('nu')
    await capture(page, 'translations/changes.png', table)
    await table.getByLabel('Select page').check()
    await table.getByLabel('Set status').selectOption('Approved')
    await button(page, 'Review 1 change').click()
    await button(page, 'Apply changes').click()
    await expect(table.getByText('No matching translations.')).toBeVisible()
  })
})
test('export and import Polish UI translations', async ({ page }, info) => {
  await isolated([pl], async () => {
    await checkout(page)
    await button(page, 'Translation table').click()
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await table.getByLabel('Namespace').selectOption('ui')
    await table.getByLabel('Review language').selectOption('pl')
    await button(page, 'Import & export').click()
    const dialog = page.getByRole('dialog', { name: 'Import & export' })
    const upload = dialog.getByLabel('Translation file')
    for (const format of ['json', 'csv', 'xlsx']) {
      await dialog.getByLabel('Export format').selectOption(format)
      await dialog.getByLabel('Export format').blur()
      if (format === 'csv') await capture(page, 'transfer/export.png', dialog)
      const download = page.waitForEvent('download')
      await button(page, 'Download').click()
      const result = await download
      const name = 'ui-pl.' + format
      const sample = readFileSync('apps/docs/public/samples/' + name)
      await result.saveAs(info.outputPath(name))
      const buffer = readFileSync(await result.path())
      if (format === 'json')
        expect(JSON.parse(buffer.toString())).toEqual({
          ui: JSON.parse(readFileSync(pl, 'utf8')).ui,
        })
      for (const contents of [buffer, sample]) {
        await upload.setInputFiles({ name, mimeType: 'application/octet-stream', buffer: contents })
        await button(page, 'Review import').click()
        await expect(dialog).toContainText('No changes · 2 skipped')
        await dialog.getByRole('button', { name: 'Back' }).click()
      }
    }
    await upload.setInputFiles({
      name: 'ui-pl.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify({ ui: { checkout: { pay: 'Kup teraz' }, new: 'Nowy' } })),
    })
    await dialog.getByLabel('Missing only').uncheck()
    await button(page, 'Review import').click()
    await expect(dialog.getByLabel('Import ui.checkout.pay')).not.toBeChecked()
    await capture(page, 'transfer/import.png', dialog)
    await button(page, 'Apply 1 change').click()
    await expect(table.getByRole('status')).toContainText('Imported 1')
    expect(JSON.parse(readFileSync(pl, 'utf8')).ui.checkout.pay).toBe('Zapłać')
    await page.keyboard.press('Escape')
    await button(page, 'File history').click()
    await page.getByLabel('Applied change').selectOption({ index: 1 })
    await button(page, 'Undo batch').click()
    await expect.poll(() => JSON.parse(readFileSync(pl, 'utf8')).ui.new).toBeUndefined()
  })
})
test('health and current view migration', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1550 })
  await checkout(page)
  await button(page, 'Project health').click()
  const dialog = page.getByRole('dialog', { name: 'Project health' })
  const migration = dialog.getByRole('region', { name: 'Migration progress' })
  await expect(migration).toBeVisible()
  await fitTool(page)
  await capture(page, 'quality/health.png', dialog)
  await migration.getByLabel('Migration scope').selectOption('preview')
  await migration.getByLabel('Migration scope').blur()
  await expect(migration).toContainText('visible keys')
  await capture(page, 'quality/migration.png', migration)
})
test('diagnostic repair', async ({ page }) => {
  await isolated([pl, metadata], async () => {
    writeFileSync(
      pl,
      readFileSync(pl, 'utf8').replace('{amount, number} {currency}', '{amount, number}'),
    )
    await checkout(page)
    await page.getByRole('button', { name: 'Diagnostics' }).click()
    const issues = page.getByRole('region', { name: 'Translation diagnostics' })
    await expect(issues).toContainText('Missing variable: currency')
    await capture(page, 'quality/diagnostics.png', issues)
    await issues.getByRole('button', { name: /views.checkout.price.*Polish/ }).click()
    const input = panel(page).getByRole('textbox', { name: 'Translation', exact: true })
    await input.press('End')
    await input.press('Space')
    await button(page, 'Insert currency in Polish').click()
    await button(page, 'Save changes').click()
    await expect(issues).toContainText('No issues found')
    await capture(page, 'quality/fixed.png', issues)
  })
})
test('pseudolocalization modes', async ({ page }) => {
  const frame = await checkout(page)
  const mode = page.getByRole('combobox', { name: 'Pseudolocalization' })
  const title = frame.getByRole('heading')
  for (const value of ['accent', 'expand', 'keys', 'missing', 'rtl', 'off']) {
    await mode.selectOption(value)
    await mode.blur()
    if (value === 'accent') await expect(title).toHaveText('Ďïñ ṽåŕüķøŕğ')
    if (value === 'expand') await expect(title).toHaveText(/.{16,}/)
    if (value === 'keys') await expect(title).toHaveText('views.checkout.title')
    if (value === 'rtl' || value === 'off')
      await expect(frame.getByRole('main')).toHaveCSS('direction', value === 'rtl' ? 'rtl' : 'ltr')
    if (value === 'expand' || value === 'rtl')
      await capture(page, 'quality/' + value + '.png', frame.getByRole('main'))
  }
})
