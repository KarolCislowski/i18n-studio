import { checkAccessibility } from '../e2e/accessibility'
import { isolated, root } from './demoFiles'
import { test, expect, type Page } from '@playwright/test'
import { resolve } from 'node:path'
import { readFileSync, writeFileSync, cpSync, rmSync, mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { button, checkout, panel } from './captureTools'
import { withWizard } from './wizardServer'

const origin = 'http://127.0.0.1:4412'
async function follow(page: Page, path: string) {
  const url = origin + '/docs/' + path
  const link = page.locator('a[href="' + url + '"]:visible')
  await expect(link).toHaveCount(1, { timeout: 2000 })
  await expect(link).toHaveAccessibleName(/opens in a new tab/i)
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
  const opened = page.waitForEvent('popup')
  await link.press('Enter')
  const guide = await opened
  await expect(guide).toHaveURL(url)
  await expect(guide.locator('main h1')).toBeVisible()
  if (url.includes('#')) await expect(guide.locator('#' + url.split('#')[1])).toBeVisible()
  expect(await guide.evaluate(() => [document.referrer, window.opener === null])).toEqual([
    '',
    true,
  ])
  await guide.close()
}
test('wizard help follows the setup step without changing the plan', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-help-'))
  try {
    cpSync(resolve('tests/cli/shop'), cwd, { recursive: true })
    await withWizard(page, cwd, resolve('packages/cli/bin/dev-i18n-studio.mjs'), async () => {
      await page.setViewportSize({ width: 390, height: 844 })
      await follow(page, 'setup/detect/')
      await checkAccessibility(page, 'Wizard help')
      await button(page, 'Continue').click()
      await page.getByLabel('Additional languages').fill('pl')
      await follow(page, 'setup/selection/')
      await button(page, 'Review plan').click()
      await page.route('**/api/setup/refresh', (route) => route.fulfill({ status: 500 }))
      await button(page, 'Check dependencies again').click()
      await follow(page, 'troubleshooting/setup/')
      await page.unroute('**/api/setup/refresh')
      await button(page, 'Check dependencies again').click()
      await expect(page.getByText(/Project checked/)).toBeVisible()
      await follow(page, 'setup/review/')
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
test('opens the plural guide by keyboard and preserves the sample', async ({ page }) => {
  await checkout(page)
  await button(page, 'views.checkout.itemCount').click()
  const count = panel(page).getByRole('spinbutton', { name: 'Preview count' })
  await count.fill('22')
  await follow(page, 'messages/plurals/')
  await checkAccessibility(page, 'Plural help')
  await expect(count).toHaveValue('22')
})
test('links a catalog failure to the retry instructions', async ({ page }) => {
  const frame = await checkout(page)
  await page.route('**/api/catalog', (route) =>
    route.request().postDataJSON().operation === 'list'
      ? route.continue()
      : route.fulfill({ status: 404, body: '' }),
  )
  await button(page, 'Inspect translations').click()
  await frame.getByRole('heading').click()
  await expect(panel(page).getByRole('alert')).toBeVisible()
  await follow(page, 'troubleshooting/connection/#retry')
  await expect(button(page, 'Retry')).toBeVisible()
})
test('keeps import choices while explaining conflicts and replacements', async ({ page }) => {
  await checkout(page)
  await button(page, 'Translation table').click()
  const table = page.getByRole('dialog', { name: 'Translation table' })
  await table.getByLabel('Namespace').selectOption('ui')
  await table.getByLabel('Review language').selectOption('pl')
  await button(page, 'Import & export').click()
  const dialog = page.getByRole('dialog', { name: 'Import & export' })
  const review = async (input: string) => {
    await dialog.getByLabel('Translation file').setInputFiles({
      name: 'ui-pl.json',
      mimeType: 'application/json',
      buffer: Buffer.from(input),
    })
    await button(page, 'Review import').click()
  }
  await dialog.getByLabel('Missing only').uncheck()
  await review('{')
  await expect(dialog.getByRole('alert')).toBeVisible()
  await follow(page, 'transfer/import/#fix')
  await review('{"ui":{"checkout":{"pay":"Kup teraz"},"new":"Nowy"}}')
  const replace = dialog.getByLabel('Import ui.checkout.pay')
  await replace.check()
  await follow(page, 'transfer/import/#review')
  await expect(replace).toBeChecked()
})
test('explains fallback chains and activation reports', async ({ page }) => {
  await checkout(page)
  await page.route('**/api/catalog', (route) => {
    const data = route.request().postDataJSON()
    if (data.operation !== 'languages') return route.continue()
    return route.fulfill({
      json:
        data.action === 'info'
          ? { defaultLocale: 'sv', drafts: ['pl'] }
          : {
              id: 'demo',
              action: 'activate',
              code: 'pl',
              files: [],
              readiness: {
                total: 0,
                approved: 0,
                filled: 0,
                routes: { strategy: 'browser' },
                issues: {
                  missing: [],
                  icu: [],
                  mismatches: [],
                  reference: [],
                  needsReview: [],
                  unreviewed: [],
                },
              },
            },
    })
  })
  await button(page, 'Settings').click()
  await button(page, 'Languages').click()
  await button(page, 'Fallbacks').click()
  await follow(page, 'languages/fallbacks/')
  await page
    .getByRole('dialog', { name: 'Settings' })
    .getByRole('button', { name: 'Back', exact: true })
    .click()
  await button(page, 'Activate').click()
  await follow(page, 'languages/activate/')
})
test('offers namespace help while preserving the proposed key', async ({ page }) => {
  const path = root + 'src/features/checkout/ClientPayment.tsx'
  await isolated([path], async () => {
    writeFileSync(path, readFileSync(path, 'utf8').replace("{t('pay')}", 'Pay now'))
    const frame = await checkout(page)
    const pay = frame.getByText('Pay now', { exact: true })
    await expect(pay).toBeVisible()
    await button(page, 'Inspect translations').click()
    await pay.click()
    const key = page.getByRole('dialog').getByLabel('Key', { exact: true })
    await key.fill('actions.payNow')
    await button(page, 'Preview changes').click()
    await expect(page.getByRole('alert')).toContainText('No translator matches')
    await follow(page, 'troubleshooting/translator/')
    await expect(key).toHaveValue('actions.payNow')
  })
})
test('preserves the draft when opening help on a save conflict', async ({ page }) => {
  const catalog = root + 'src/shared/i18n/sv.json'
  await isolated([catalog], async () => {
    await checkout(page)
    await button(page, 'views.checkout.title').click()
    const editor = panel(page).getByRole('textbox', { name: 'Translation', exact: true })
    await editor.fill('Min varukorg')
    writeFileSync(
      catalog,
      readFileSync(catalog, 'utf8').replace('Din varukorg', 'Din nya varukorg'),
    )
    await button(page, 'Save changes').click()
    await expect(button(page, 'Compare versions')).toBeVisible()
    await follow(page, 'translations/conflicts/')
    await expect(editor).toHaveValue('Min varukorg')
  })
})
test('offers recovery help after setup and hides help without a docs origin', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-recovery-help-'))
  const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
  try {
    cpSync(resolve('tests/cli/shop'), cwd, { recursive: true })
    const file = resolve(cwd, 'package.json')
    const manifest = JSON.parse(readFileSync(file, 'utf8'))
    manifest.dependencies['next-intl'] = '^4'
    writeFileSync(file, JSON.stringify(manifest))
    await withWizard(page, cwd, cli, async () => {
      await button(page, 'Continue').click()
      await page.getByLabel('Additional languages').fill('pl')
      await button(page, 'Review plan').click()
      await button(page, 'Apply changes').click()
      await follow(page, 'setup/recovery/')
    })
    await withWizard(
      page,
      cwd,
      cli,
      async () => {
        await expect(page.getByRole('heading', { name: 'Previous setup found' })).toBeVisible()
        await expect(page.locator('a.studio-help,meta[name="studio-handbook"]')).toHaveCount(0)
      },
      { I18N_STUDIO_DOCS_ORIGIN: '' },
    )
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
