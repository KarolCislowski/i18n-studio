import { test, expect, type Page } from '@playwright/test'
import { button, panel, checkout, capture } from './captureTools'

async function variables(page: Page, key: string, inputs: [string, string, string][]) {
  await checkout(page)
  await button(page, 'Add key').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Key', { exact: true }).fill(key)
  await button(page, 'Variables').click()
  for (const [name, type, sample] of inputs) {
    await dialog.getByLabel('Variable name').fill(name)
    await dialog.getByLabel('Variable type').selectOption(type)
    if (type === 'currency') await dialog.getByLabel('Currency code').selectOption('USD')
    await button(page, 'Add variable').click()
    await dialog.getByLabel('Sample for ' + name).fill(sample)
  }
  return dialog
}
test('message variables in both languages', async ({ page }) => {
  const dialog = await variables(page, 'views.checkout.welcome', [['name', 'text', 'Ada']])
  for (const [lang, prefix] of [
    ['Swedish', 'Hej '],
    ['Polish', 'Cześć '],
  ] as const) {
    await dialog.getByLabel(lang + ' translation').fill(prefix)
    await button(page, 'Insert name in ' + lang).click()
    await expect(dialog.getByLabel(lang + ' translation')).toHaveValue(prefix + '{name}')
  }
  await expect(dialog.getByText('Cześć Ada', { exact: true })).toBeVisible()
  await capture(page, 'messages/variables.png', dialog)
})
test('message date time and currency across daylight saving', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1400 })
  const dialog = await variables(page, 'views.checkout.deliveryTime', [
    ['day', 'date', '2026-03-28T23:30'],
    ['clock', 'time', '2026-03-29T01:30'],
    ['total', 'currency', '12.5'],
  ])
  const text = dialog.getByLabel('Swedish translation')
  for (const name of ['day', 'clock', 'total']) {
    if (name !== 'day') await text.fill((await text.inputValue()) + ' · ')
    await button(page, 'Insert ' + name + ' in Swedish').click()
  }
  const zone = dialog.getByLabel('Preview time zone for Swedish')
  await zone.selectOption('Europe/Warsaw')
  await zone.blur()
  await expect(dialog.locator('.variable-preview [lang=sv]')).toContainText('03:30')
  await capture(page, 'messages/numbers.png', dialog)
})
test('message sample price inside the preview', async ({ page }) => {
  const frame = await checkout(page)
  await button(page, 'views.checkout.price').click()
  await panel(page).getByLabel('Sample for amount').fill('13.5')
  await panel(page).getByLabel('Sample for currency').fill('EUR')
  const price = frame.locator('[data-i18n-key="views.checkout.price"]')
  await expect(price).toHaveText('99 SEK')
  await button(page, 'Show in app').click()
  await expect(price).toHaveText('13,5 EUR')
  await capture(page, 'messages/samples.png')
  await button(page, 'Reset preview').click()
  await expect(price).toHaveText('99 SEK')
})
test('message options and ordinal positions', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1500 })
  await checkout(page)
  await button(page, 'views.checkout.paymentStatus').click()
  const option = panel(page).getByLabel('Preview option')
  await option.selectOption('paid')
  await option.blur()
  const forms = panel(page).locator('.variant:visible')
  await expect(forms).toContainText('Betald')
  await capture(page, 'messages/choices.png', forms)
  await button(page, 'views.checkout.deliveryDay').click()
  const position = panel(page).getByLabel('Preview position')
  await position.fill('22')
  await position.blur()
  await expect(forms).toContainText('Leverans den 22:a dagen')
  await capture(page, 'messages/ordinal.png', forms)
})
test('message rich text and renderer validation', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1250 })
  await checkout(page)
  await button(page, 'views.checkout.offer').click()
  const inspector = panel(page)
  await inspector.getByLabel('Sample for shop').fill('Fika')
  await inspector.getByLabel('Text in link').fill('Din kod')
  await inspector.getByLabel('Text in link').blur()
  await expect(inspector.getByRole('group', { name: 'Rich text preview' })).toContainText('Din kod')
  await capture(page, 'messages/rich-text.png', inspector)
  await button(page, 'ICU source').click()
  await inspector
    .getByRole('textbox', { name: 'Translation', exact: true })
    .fill('<unknown>Din kod</unknown>')
  await expect(inspector.getByRole('alert')).toContainText('Unknown tag')
  await expect(button(page, 'Save changes')).toBeDisabled()
})
test('message Polish ICU source', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 920 })
  await checkout(page)
  await button(page, 'views.checkout.itemCount').click()
  await panel(page).getByLabel('Editing language').selectOption('pl')
  await expect(panel(page).getByLabel('few form', { exact: true })).toHaveValue('# produkty')
  await button(page, 'ICU source').click()
  await expect(panel(page).getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    /few \{# produkty\}/,
  )
  await capture(page, 'messages/icu.png', panel(page))
})
