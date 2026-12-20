import { readFileSync, writeFileSync } from 'node:fs'
import { test, expect, type Page, type Locator } from '@playwright/test'

async function open(page: Page, name: string) {
  await page.clock.setFixedTime(new Date('2026-01-15T12:00:00Z'))
  await page.goto('/')
  await page.getByRole('button', { name, exact: true }).click()
  return page.frameLocator('iframe[title="Application preview"]')
}
async function capture(page: Page, name: string, crop?: Locator) {
  await expect(page.getByText('Connected', { exact: true })).toBeVisible()
  await page.mouse.move(0, 0)
  for (const frame of page.frames()) {
    await frame.evaluate(async () => {
      await document.fonts.ready
      await Promise.all(Array.from(document.images, (img) => img.decode()))
    })
  }
  const path = name.split('/')
  if (crop) await expect(crop).toHaveScreenshot(path)
  else await expect(page).toHaveScreenshot(path)
}
test('coffee shop overview', async ({ page }) => {
  const shop = await open(page, 'Coffee shop')
  await expect(shop.getByRole('article')).toHaveCount(6)
  await expect(
    page.getByRole('button', { name: 'views.shop.notes.sol', exact: true }),
  ).toBeVisible()
  await capture(page, 'workspace/overview.png')
})
test('source key for the product button', async ({ page }) => {
  const shop = await open(page, 'Product details')
  const add = shop.getByRole('button', { name: 'Lägg i varukorgen' })
  await expect(add).toBeVisible()
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await add.click()
  await expect(page.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    'Lägg i varukorgen',
  )
  await capture(page, 'workspace/inspector.png')
})
test('same product in Swedish and Polish', async ({ page }) => {
  const shop = await open(page, 'Product details')
  await expect(shop.getByRole('heading', { name: 'Duna', exact: true })).toBeVisible()
  for (const name of ['Toggle inspector', 'Toggle catalog', 'Compare languages']) {
    await page.getByRole('button', { name }).click()
  }
  await expect(
    page
      .frameLocator('iframe[title="Preview 1"]')
      .getByRole('button', { name: 'Lägg i varukorgen' }),
  ).toBeVisible()
  await expect(
    page
      .frameLocator('iframe[title="Preview 2"]')
      .getByRole('button', { name: 'Dodaj do koszyka' }),
  ).toBeVisible()
  await capture(page, 'workspace/compare.png')
})
test('Polish plural forms for 22 items', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 1550 })
  await open(page, 'Checkout')
  await page.getByRole('button', { name: 'views.checkout.itemCount', exact: true }).click()
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  await panel.getByLabel('Editing language').selectOption('pl')
  const count = panel.getByRole('spinbutton', { name: 'Preview count' })
  await count.fill('22')
  await count.blur()
  await expect(panel.getByRole('group', { name: 'Formatted message' })).toHaveText('22 produkty')
  const forms = panel.locator('.variant:visible')
  await expect(forms).toBeInViewport({ ratio: 1 })
  await capture(page, 'messages/plurals.png', forms)
})
test('shop navigation translations', async ({ page }) => {
  await open(page, 'Checkout')
  await page.getByRole('button', { name: 'Translation table', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Translation table' })
  await dialog.getByLabel('Namespace').selectOption('views.shop.nav')
  await dialog.getByLabel('Namespace').blur()
  await dialog.getByRole('searchbox').blur()
  await expect(dialog.getByRole('row')).toHaveCount(4)
  await capture(page, 'translations/table.png', dialog)
})

function button(page: Page, name: string) {
  return page.getByRole('button', { name, exact: true })
}
function panel(page: Page) {
  return page.getByRole('region', { name: 'Translation inspector' })
}
async function checkout(page: Page) {
  const frame = await open(page, 'Checkout')
  await expect(frame.getByRole('heading', { name: 'Din varukorg' })).toBeVisible()
  return frame
}
test('workspace address suggestions', async ({ page }) => {
  const frame = await open(page, 'Coffee shop')
  await expect(frame.getByRole('article')).toHaveCount(6)
  const address = page.getByRole('combobox', { name: 'Preview address' })
  await address.click()
  await address.fill('shop')
  await address.press('ArrowDown')
  await expect(page.getByRole('listbox', { name: 'Address suggestions' })).toBeVisible()
  await capture(page, 'workspace/routes.png')
})
test('workspace mobile and external previews', async ({ page }) => {
  const frame = await open(page, 'Coffee shop')
  await expect(frame.getByRole('article')).toHaveCount(6)
  await button(page, 'Mobile preview').click()
  await capture(page, 'workspace/preview.png')
  const popup = page.waitForEvent('popup')
  await button(page, 'Open externally').click()
  const tab = await popup
  await expect(tab.getByRole('article')).toHaveCount(6)
  await tab.setViewportSize({ width: 1000, height: 780 })
  await tab.mouse.move(0, 0)
  await tab.evaluate(async () => {
    await document.fonts.ready
    await Promise.all(Array.from(document.images, (img) => img.decode()))
  })
  await expect(tab).toHaveScreenshot(['workspace', 'external.png'])
  await button(page, 'Return to embedded preview').click()
  await expect(frame.getByRole('article')).toHaveCount(6)
})
test('workspace input attributes', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 735 })
  const frame = await checkout(page)
  await button(page, 'Inspect translations').click()
  await frame.getByRole('textbox', { name: 'Rabattkod' }).click()
  await button(page, 'Placeholder').click()
  await expect(panel(page).getByText('views.checkout.discountHint', { exact: true })).toBeVisible()
  await capture(page, 'workspace/attribute.png', panel(page))
})
test('workspace regional preview', async ({ page }) => {
  const frame = await checkout(page)
  await page.getByLabel('Preview language').selectOption('pl')
  await expect(frame.getByRole('heading')).toHaveText('Twój koszyk')
  await button(page, 'Locale simulator').click()
  const dialog = page.getByRole('dialog', { name: 'Locale simulator' })
  await dialog.getByLabel('Regional preset').selectOption('sv-SE')
  await dialog.getByLabel('Regional preset').blur()
  await capture(page, 'workspace/regional.png', dialog)
  await button(page, 'Apply settings').click()
  await expect(frame.locator('time')).toHaveText([/01:30/, /03:30/])
})
test('workspace currency comparison', async ({ page }) => {
  await checkout(page)
  await button(page, 'Formats').click()
  const dialog = page.getByRole('dialog', { name: 'Format playground' })
  await dialog.getByLabel('Format preset').selectOption('currency')
  await dialog.getByLabel('Amount').fill('12345.6')
  await dialog.getByLabel('Currency code').fill('USD')
  await dialog.getByLabel('Additional locale').fill('en-US')
  await button(page, 'Add locale').click()
  await expect(dialog.getByLabel('en-US result')).toHaveText('$12,345.60')
  await capture(page, 'workspace/formats.png', dialog)
})
test('workspace scoped key list', async ({ page }) => {
  const frame = await open(page, 'Empty cart')
  await expect(frame.getByRole('heading')).toHaveText('Din varukorg är tom')
  await expect(button(page, 'views.checkout.empty')).toBeVisible()
  await expect(button(page, 'ui.checkout.pay')).toHaveCount(0)
  await capture(page, 'translations/explorer.png')
})
test('workspace key segments', async ({ page }) => {
  await checkout(page)
  await button(page, 'Add key').click()
  const dialog = page.getByRole('dialog')
  const key = dialog.getByLabel('Key', { exact: true })
  await expect(dialog.getByRole('option')).toHaveText(['ui', 'views'])
  await key.fill('views.')
  await key.press('ArrowDown')
  await expect(dialog.getByRole('option', { name: 'checkout' })).toBeVisible()
  await capture(page, 'translations/create.png', dialog)
  await key.press('Escape')
  await key.fill('views.checkout.delivery')
  await dialog.getByLabel('Swedish translation').fill('Frakt')
  await dialog.getByLabel('Polish translation').fill('Dostawa')
  await button(page, 'Preview changes').click()
  await expect(button(page, 'Apply changes')).toBeVisible()
  await capture(page, 'translations/confirm.png', dialog)
})
test('workspace bilingual edits', async ({ page }) => {
  await page.setViewportSize({ width: 1600, height: 810 })
  await checkout(page)
  await button(page, 'ui.checkout.pay').click()
  const inspector = panel(page)
  const editor = inspector.getByRole('textbox', { name: 'Translation', exact: true })
  await expect(editor).toHaveValue('Betala')
  await editor.fill('Betala nu')
  await inspector.getByLabel('Editing language').selectOption('pl')
  await expect(editor).toHaveValue('Zapłać')
  await editor.fill('Zapłać teraz')
  await editor.blur()
  await expect(inspector.getByText('Unsaved changes in Swedish, Polish')).toBeVisible()
  await capture(page, 'translations/edit.png', inspector)
})
test('workspace translation memory', async ({ page }) => {
  await checkout(page)
  await button(page, 'Add key').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.newPay')
  const source = dialog.getByLabel('Swedish translation')
  await source.fill('Betala nu')
  await source.blur()
  const hit = dialog.getByRole('group', { name: 'ui.common.pay' })
  await expect(hit).toBeVisible()
  await capture(page, 'translations/memory.png', dialog)
  await hit.getByRole('button', { name: 'Copy translations' }).click()
  await expect(source).toHaveValue('Betala nu')
  await expect(dialog.getByLabel('Polish translation')).toHaveValue('Zapłać')
})
test('workspace glossary entry', async ({ page }) => {
  await checkout(page)
  await button(page, 'ui.checkout.pay').click()
  await button(page, 'Context & glossary').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Description').fill('Confirm the order')
  await dialog.getByLabel('Usage').fill('Checkout footer')
  await dialog.getByLabel('Tone').fill('Formal')
  await dialog.getByLabel('Character limit').fill('12')
  await dialog.getByLabel('Review status').selectOption('Approved')
  await button(page, 'Add term').click()
  await dialog.getByLabel('Avoid').fill('Köp')
  await dialog.getByLabel('Preferred term').fill('Betala')
  await dialog.getByLabel('Preferred term').blur()
  await capture(page, 'translations/context.png', dialog)
})

const shopCatalog = 'apps/playground-next/.next-e2e/docs/src/shared/i18n/sv.json'
test('workspace recovery from a conflicting edit', async ({ page }) => {
  const original = readFileSync(shopCatalog, 'utf8')
  await checkout(page)
  await button(page, 'views.checkout.title').click()
  const editor = panel(page).getByRole('textbox', { name: 'Translation', exact: true })
  await expect(editor).toHaveValue('Din varukorg')
  await editor.fill('Min varukorg')
  try {
    writeFileSync(shopCatalog, original.replace('Din varukorg', 'Din nya varukorg'))
    await button(page, 'Save changes').click()
    await button(page, 'Compare versions').click()
    const versions = page.getByRole('dialog', { name: 'Compare versions' })
    await expect(versions.getByRole('group', { name: 'File version' })).toHaveText(
      'Din nya varukorg',
    )
    await capture(page, 'translations/conflicts.png', versions)
    await button(page, 'Use file version').click()
    await button(page, 'Apply to editor').click()
    await expect(editor).toHaveValue('Din nya varukorg')
  } finally {
    writeFileSync(shopCatalog, original)
  }
})
test('workspace recovery of a saved version', async ({ page }) => {
  const original = readFileSync(shopCatalog, 'utf8')
  const frame = await checkout(page)
  await button(page, 'views.checkout.title').click()
  const editor = panel(page).getByRole('textbox', { name: 'Translation', exact: true })
  await expect(editor).toHaveValue('Din varukorg')
  await editor.fill('{broken')
  await button(page, 'Save changes').click()
  await expect(panel(page).getByRole('alert')).toContainText('ICU')
  await expect(editor).toHaveValue('{broken')
  await editor.fill('Min varukorg')
  try {
    await button(page, 'Save changes').click()
    await expect(frame.getByRole('heading')).toHaveText('Min varukorg')
    await button(page, 'Version history').click()
    const dialog = page.getByRole('dialog', { name: 'Version history' })
    await expect(dialog.getByRole('listitem')).toHaveCount(1)
    await capture(page, 'translations/history.png', dialog)
    await page.keyboard.press('Escape')
    await button(page, 'Undo save').click()
    await expect(frame.getByRole('heading')).toHaveText('Din varukorg')
    expect(readFileSync(shopCatalog, 'utf8')).toBe(original)
  } finally {
    writeFileSync(shopCatalog, original)
  }
})
test('workspace recovery of a file batch', async ({ page }) => {
  const paths = [shopCatalog, shopCatalog.replace('/sv.json', '/pl.json')]
  const originals = paths.map((path) => readFileSync(path, 'utf8'))
  await checkout(page)
  await button(page, 'Add key').click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.delivery')
  await dialog.getByLabel('Swedish translation').fill('Frakt')
  await dialog.getByLabel('Polish translation').fill('Dostawa')
  try {
    await button(page, 'Create').click()
    await expect(dialog).toBeHidden()
    await button(page, 'File history').click()
    const history = page.getByRole('dialog', { name: 'File history' })
    await history.getByLabel('Applied change').selectOption({ index: 1 })
    await history
      .getByLabel('Changed file', { exact: true })
      .selectOption({ label: 'src/shared/i18n/sv.json' })
    await expect(history.locator('.file-diff ins')).toContainText('Frakt')
    await history.getByLabel('Changed file', { exact: true }).blur()
    await capture(page, 'translations/files.png', history.locator('.review-files'))
    const changed = readFileSync(shopCatalog, 'utf8')
    writeFileSync(shopCatalog, changed + ' ')
    await button(page, 'Undo batch').click()
    await expect(history.getByRole('alert')).toContainText('sv.json')
    writeFileSync(shopCatalog, changed)
    await button(page, 'Undo batch').click()
    await expect(button(page, 'Redo batch')).toBeVisible()
    expect(paths.map((path) => readFileSync(path, 'utf8'))).toEqual(originals)
    await button(page, 'Redo batch').click()
    await expect(button(page, 'Undo batch')).toBeVisible()
    expect(readFileSync(shopCatalog, 'utf8')).toBe(changed)
  } finally {
    paths.forEach((path, index) => writeFileSync(path, originals[index]!))
  }
})
