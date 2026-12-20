import { test, expect } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'
import { button, checkout, capture, panel } from './captureTools'
import { isolated, root } from './demoFiles'

test('keyboard suggestion and focus restoration', async ({ page }) => {
  await checkout(page)
  await button(page, 'Add key').press('Enter')
  const dialog = page.getByRole('dialog')
  const key = dialog.getByLabel('Key', { exact: true })
  await expect(key).toBeFocused()
  await key.fill('views.')
  await expect(dialog.getByRole('option').first()).toBeVisible()
  await key.press('ArrowDown')
  await capture(page, 'reference/keyboard.png', dialog)
  await key.press('Escape')
  await expect(dialog).toBeVisible()
  await key.press('Escape')
  const usage = button(page, 'Key usage')
  await usage.press('Enter')
  await expect(page.getByRole('dialog', { name: 'Key usage' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(usage).toBeFocused()
})
test('unavailable catalog and retry', async ({ page }) => {
  const frame = await checkout(page)
  await page.route('**/api/catalog', (route) =>
    route.request().postDataJSON().operation === 'list'
      ? route.continue()
      : route.fulfill({ status: 404, body: '' }),
  )
  await button(page, 'Inspect translations').click()
  await frame.getByRole('heading').click()
  await expect(panel(page).getByRole('alert')).toContainText('pnpm dev:i18n')
  await capture(page, 'troubleshooting/connection.png', panel(page))
  await page.unroute('**/api/catalog')
  await panel(page).getByRole('button', { name: 'Retry' }).click()
  await expect(panel(page).getByRole('textbox', { name: 'Translation' })).toHaveValue(
    'Din varukorg',
  )
})
for (const scoped of [true, false]) {
  test(scoped ? 'namespace mismatch' : 'first translator preview', async ({ page }) => {
    const frame = await checkout(page)
    const path = root + 'src/features/checkout/ClientPayment.tsx'
    await isolated([path], async () => {
      const source = readFileSync(path, 'utf8').replace("{t('pay')}", 'Pay now')
      writeFileSync(
        path,
        scoped
          ? source
          : "'use client'\nexport default function ClientPayment(){\n  return <button>Pay now</button>\n}\n",
      )
      const label = frame.getByText('Pay now', { exact: true })
      await expect(label).toBeVisible()
      await button(page, 'Inspect translations').click()
      await label.click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Key', { exact: true }).fill('actions.payNow')
      await button(page, 'Preview changes').click()
      await expect(dialog).toContainText(scoped ? 'No translator matches' : 'useTranslations')
      await capture(
        page,
        scoped ? 'troubleshooting/translator.png' : 'troubleshooting/insert.png',
        dialog,
      )
    })
  })
}
