import { checkAccessibility } from './accessibility'
import { createHash } from 'node:crypto'
import { existsSync, readFileSync, writeFileSync, unlinkSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

async function openCheckout(page: Page) {
  await page.goto('/')
  const frame = page.locator('iframe[title="Application preview"]')
  await expect(frame).toBeVisible()
  await page.getByRole('button', { name: 'Checkout', exact: true }).click()
  const checkout = frame.contentFrame()
  await expect(checkout.getByRole('heading')).toBeVisible()
  expect(page.context().pages()).toHaveLength(1)
  return checkout
}

test('inspects identical server and client labels independently', async ({ page }) => {
  const checkout = await openCheckout(page)
  const labels = checkout.getByRole('button', { name: 'Betala', exact: true })
  await expect(labels.first()).toHaveAttribute('data-i18n-key', 'ui.checkout.pay')
  await expect(labels.last()).toHaveAttribute('data-i18n-key', 'ui.common.pay')
  await expect(labels).toHaveCount(2)
  const toggle = page.getByRole('button', { name: 'Inspect translations' })
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await labels.first().hover()
  await expect(labels.first()).toHaveCSS('outline-style', 'solid')
  await labels.first().click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await expect(inspector.getByText('ui.checkout.pay', { exact: true })).toBeVisible()
  for (const text of ['View UI', 'sv.json', 'sv', 'Betala', 'Zapłać']) {
    await expect(inspector.getByText(text, { exact: true }).first()).toBeVisible()
  }
  await labels.last().click()
  await expect(inspector.getByText('ui.common.pay', { exact: true })).toBeVisible()
  await expect(inspector.getByText('Shared UI')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await labels.first().click()
  await expect(inspector.getByText('ui.common.pay', { exact: true })).toBeVisible()
})

test('previews Polish on the same route and restores the profile language', async ({ page }) => {
  const checkout = await openCheckout(page)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await checkout.getByRole('button', { name: 'Betala' }).first().click()
  await expect(page.getByText('sv.json')).toBeVisible()
  const url = await checkout.locator('html').evaluate((el) => el.ownerDocument.URL)
  const language = page.getByRole('combobox', { name: 'Preview language' })
  await expect(language).toHaveValue('profile')
  await language.selectOption('sv')
  await expect(language).toHaveValue('sv')
  await language.selectOption('pl')
  await expect(language).toHaveValue('pl')
  await expect(checkout.locator('html')).toHaveAttribute('lang', 'pl')
  await expect(checkout.getByRole('heading', { name: 'Twój koszyk' })).toBeVisible()
  await expect(checkout.getByRole('button', { name: 'Zapłać' })).toHaveCount(2)
  expect(await checkout.locator('html').evaluate((el) => el.ownerDocument.URL)).toBe(url)
  await expect(page.getByText('pl.json')).toBeVisible()
  await expect(
    page.getByRole('region', { name: 'Translation inspector' }).getByText('ui.checkout.pay'),
  ).toBeVisible()
  await checkout.getByRole('button', { name: 'Zapłać' }).last().click()
  await expect(
    page.getByRole('region', { name: 'Translation inspector' }).getByText('ui.common.pay'),
  ).toBeVisible()
  await expect(page.getByText('pl.json')).toBeVisible()
  await page.getByRole('button', { name: 'Reload preview' }).click()
  await expect(checkout.locator('html')).toHaveAttribute('lang', 'pl')
  await expect(page.getByRole('button', { name: 'Inspect translations' })).toBeVisible()
  await language.selectOption('profile')
  await expect(language).toHaveValue('profile')
  await expect(checkout.getByRole('button', { name: 'Betala' })).toHaveCount(2)
  await expect(checkout.locator('html')).toHaveAttribute('lang', 'sv')
  expect(await checkout.locator('html').evaluate((el) => el.ownerDocument.URL)).toBe(url)
  await expect(page.getByText('sv.json')).toBeVisible()
  const cookies = await page.context().cookies(url)
  expect(cookies.map((cookie) => cookie.name)).not.toContain('i18n-studio-locale')
})

test('edits only the selected Polish message and keeps the draft on errors', async ({ page }) => {
  const directory = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const pl = directory + 'pl.json'
  const sv = directory + 'sv.json'
  const original = readFileSync(pl, 'utf8')
  const swedish = readFileSync(sv, 'utf8')
  const checkout = await openCheckout(page)
  await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
  await expect(checkout.getByRole('button', { name: 'Zapłać' })).toHaveCount(2)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await checkout.getByRole('button', { name: 'Zapłać' }).last().click()
  const editor = page.getByRole('textbox', { name: 'Translation' })
  const save = page.getByRole('button', { name: 'Save changes' })
  await expect(editor).toHaveValue('Zapłać')
  await editor.fill('{broken')
  await save.click()
  await expect(page.getByRole('alert')).toContainText('ICU')
  await expect(editor).toHaveValue('{broken')
  expect(readFileSync(pl, 'utf8')).toBe(original)
  try {
    await editor.fill('Przejdź do płatności')
    await page.getByRole('button', { name: 'Review catalog file' }).click()
    await expect(page.locator('.file-diff ins')).toContainText('Przejdź do płatności')
    expect(readFileSync(pl, 'utf8')).toBe(original)
    await save.click()
    await expect(page.getByRole('status')).toHaveText('Saved')
    await expect(checkout.getByRole('button', { name: 'Przejdź do płatności' })).toHaveCount(1)
    await expect(checkout.getByRole('button', { name: 'Zapłać' })).toHaveCount(1)
    const updated = original.replace('Zapłać', 'Przejdź do płatności')
    expect(readFileSync(pl, 'utf8')).toBe(updated)
    expect(readFileSync(sv, 'utf8')).toBe(swedish)
    await editor.fill('Draft')
    const external = updated.replace('Przejdź do płatności', 'Opłać zamówienie')
    writeFileSync(pl, external)
    await save.click()
    await expect(page.getByRole('alert')).toContainText('changed')
    await expect(editor).toHaveValue('Draft')
    expect(readFileSync(pl, 'utf8')).toBe(external)
    await page.getByRole('button', { name: 'Discard draft and reload' }).click()
    await expect(editor).toHaveValue('Opłać zamówienie')
    await page.getByRole('button', { name: 'Favorites and recent activity' }).click()
    await expect(page.getByRole('region', { name: 'Recently edited keys' })).toContainText(
      'ui.common.pay',
      { timeout: 2000 },
    )
    expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain(
      'Przejdź do płatności',
    )
    await page.keyboard.press('Escape')
    await expect(page.locator('dd[lang=pl]')).toHaveText('Opłać zamówienie')
  } finally {
    writeFileSync(pl, original)
  }
})

test('rejects foreign origins and unsigned writes', async ({ request, baseURL }) => {
  const endpoint = '/api/catalog'
  const data = { key: 'ui.common.pay', locale: 'pl' }
  const foreign = await request.post(endpoint, { headers: { Origin: 'https://example.org' }, data })
  expect(foreign.status()).toBe(403)
  const unsigned = await request.post(endpoint, {
    headers: { Origin: String(baseURL) },
    data: { ...data, value: 'bad', revision: 'invalid', token: 'invalid' },
  })
  expect(unsigned.status()).toBe(403)
})

test('selects a visible key from the sidebar and changes preview width', async ({ page }) => {
  const checkout = await openCheckout(page)
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  await expect(
    page.getByRole('region', { name: 'Translation inspector' }).getByText('views.checkout.title'),
  ).toBeVisible()
  await expect(checkout.getByRole('heading')).toHaveCSS('outline-style', 'solid')
  await page.getByRole('button', { name: 'Mobile preview' }).click()
  await expect(page.locator('iframe')).toHaveCSS('width', '390px')
  await page.getByRole('button', { name: 'Desktop preview' }).click()
  await expect(page.locator('iframe')).not.toHaveCSS('width', '390px')
})

test('filters keys and keeps the draft when the inspector is collapsed', async ({ page }) => {
  await openCheckout(page)
  await page.getByRole('searchbox').fill('title')
  await expect(page.getByRole('button', { name: 'ui.common.pay' })).toHaveCount(0)
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  const editor = page.getByRole('textbox', { name: 'Translation' })
  await expect(editor).toHaveValue('Din varukorg')
  await editor.fill('Local draft')
  const toggle = page.getByRole('button', { name: 'Toggle inspector' })
  await toggle.click()
  await expect(editor).toBeHidden()
  await toggle.click()
  await expect(editor).toHaveValue('Local draft')
})

test('can inspect externally and return to the embedded playground', async ({ page }) => {
  await openCheckout(page)
  const opened = page.waitForEvent('popup')
  await page.getByRole('button', { name: 'Open externally' }).click()
  const external = await opened
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await external.getByRole('heading').click()
  await expect(page.getByRole('textbox', { name: 'Translation' })).toHaveValue('Din varukorg')
  await page.getByRole('button', { name: 'Return to embedded preview' }).click()
  await expect(page.frameLocator('iframe').getByRole('heading')).toBeVisible()
})

test('fits a narrow screen without horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 760 })
  await openCheckout(page)
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  await expect(page.getByRole('textbox', { name: 'Translation' })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
})

test('creates a nested key, finds its missing locale and fills it without changing checkout', async ({
  page,
}) => {
  const checkout = await openCheckout(page)
  const directory = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const pl = directory + 'pl.json'
  const sv = directory + 'sv.json'
  const before = readFileSync(pl, 'utf8')
  await page.getByRole('button', { name: 'Add key' }).click({ timeout: 4000 })
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Key').fill('ui.checkout.pay')
  await dialog.getByLabel('Polish translation').fill('Test')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expect(dialog.getByRole('alert')).toContainText('already exists')
  expect(readFileSync(pl, 'utf8')).toBe(before)
  await dialog.getByLabel('Key').fill('views.cart.empty.title')
  await dialog.getByLabel('Polish translation').fill('{broken')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expect(dialog.getByRole('alert')).toContainText('ICU')
  expect(readFileSync(pl, 'utf8')).toBe(before)
  await dialog.getByLabel('Polish translation').fill('Pusty koszyk')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expect(dialog).toBeHidden()
  expect(JSON.parse(readFileSync(pl, 'utf8')).views.cart.empty.title).toBe('Pusty koszyk')
  await page.reload()
  await page.getByRole('button', { name: /Missing \d+ translations/ }).click()
  const key = page.getByRole('button', { name: 'views.cart.empty.title' })
  await expect(key).toBeVisible()
  await expect(page.getByRole('button', { name: 'views.checkout.title' })).toHaveCount(0)
  await key.click()
  await page.getByRole('button', { name: 'Add Swedish translation' }).click()
  await expect(dialog.getByLabel('Key')).toHaveValue('views.cart.empty.title')
  await dialog.getByLabel('Swedish translation').fill('Tom varukorg')
  await dialog.getByRole('button', { name: 'Create' }).click()
  await expect(dialog).toBeHidden()
  await expect(key).toHaveCount(0)
  await expect(page.getByText('No missing translations')).toBeVisible()
  expect(JSON.parse(readFileSync(sv, 'utf8')).views.cart.empty.title).toBe('Tom varukorg')
  await page.getByRole('button', { name: 'All keys' }).click()
  await key.click()
  await expect(page.getByRole('textbox', { name: 'Translation' })).toHaveValue('Tom varukorg')
  await expect(checkout.getByText('Tom varukorg')).toHaveCount(0)
  await page.getByRole('button', { name: 'Current view' }).click()
  await expect(key).toHaveCount(0)
})

test('can inspect a rendered label with an absent translation in another catalog', async ({
  page,
}) => {
  const pl = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const original = readFileSync(pl, 'utf8')
  const messages = JSON.parse(original)
  delete messages.ui.common.pay
  writeFileSync(pl, JSON.stringify(messages))
  try {
    const checkout = await openCheckout(page)
    await expect(page.getByRole('button', { name: 'ui.common.pay' }).locator('small')).toHaveText(
      'PL',
    )
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await checkout.getByRole('button', { name: 'Betala' }).last().click()
    await expect(page.getByRole('button', { name: 'Add Polish translation' })).toBeVisible()
    await expect(page.getByRole('textbox', { name: 'Translation' })).toHaveValue('Betala')
  } finally {
    writeFileSync(pl, original)
  }
})

test('explains a missing catalog API and loads the translation after retry', async ({ page }) => {
  const checkout = await openCheckout(page)
  await page.route('**/api/catalog', async (route) => {
    const body = route.request().postDataJSON()
    if (body.operation === 'list') return route.continue()
    return route.fulfill({ status: 404, body: '' })
  })
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await checkout.getByRole('heading').click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await expect(inspector.getByRole('alert')).toContainText('pnpm dev:i18n')
  await page.unroute('**/api/catalog')
  await inspector.getByRole('button', { name: 'Retry' }).click()
  await expect(inspector.getByRole('textbox', { name: 'Translation' })).toHaveValue('Din varukorg')
})

test('switches configured checkout variants and updates the visible keys', async ({ page }) => {
  const frame = await openCheckout(page)
  const view = page.getByRole('button', { name: 'Current view' })
  const empty = page.getByRole('button', { name: 'views.checkout.empty' })
  const pay = page.getByRole('button', { name: 'ui.checkout.pay' })
  await expect(pay).toBeVisible()
  await expect(empty).toHaveCount(0)
  await expect(view).toHaveAttribute('aria-pressed', 'true')
  await page.getByRole('button', { name: 'Empty cart' }).click({ timeout: 3000 })
  await expect(frame.getByRole('heading', { name: 'Din varukorg är tom' })).toBeVisible()
  await expect(page.getByRole('combobox', { name: 'Preview address' })).toHaveValue(
    '/checkout?cart=empty',
  )
  await expect(empty).toBeVisible()
  await expect(pay).toHaveCount(0)
  const diagnostics = page.getByRole('button', { name: 'Diagnostics' })
  await diagnostics.click()
  await diagnostics.click()
  await expect(view).toHaveAttribute('aria-pressed', 'true')
  await expect(pay).toHaveCount(0)
  await page.getByRole('button', { name: 'Checkout', exact: true }).click()
  await expect(frame.getByRole('button', { name: 'Betala' })).toHaveCount(2)
  await expect(pay).toBeVisible()
  await expect(empty).toHaveCount(0)
})

test('previews verified JSX and offers a local editor link without writing @a11y', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await frame.getByText('Free shipping', { exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Add key' })
  await dialog.getByLabel('Key').fill('views.checkout.delivery')
  await dialog.getByRole('button', { name: 'View source' }).click({ timeout: 2000 })
  await expect(dialog.getByRole('region', { name: 'Component source' })).toContainText(
    '<small>Free shipping</small>',
  )
  await expect(dialog.getByRole('link', { name: 'Open in VS Code' })).toHaveAttribute(
    'href',
    /^vscode:\/\/file\/.*checkout\/index\.tsx:\d+:\d+$/,
  )
  await checkAccessibility(page, 'Source inspection')
  await dialog.getByRole('button', { name: 'Hide source' }).click()
  await expect(dialog.getByLabel('Key')).toHaveValue('views.checkout.delivery')
})

test('discovers hardcoded text and creates a catalog key only after confirmation', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(path, 'utf8')
  const list = page.getByRole('region', { name: 'Hardcoded text' })
  await expect(list.getByRole('button')).toHaveCount(1)
  const shipping = frame.getByText('Free shipping', { exact: true })
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await expect(shipping).toHaveCSS('outline-style', 'dashed')
  await shipping.click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Free shipping')
  await expect(dialog.getByLabel('Polish translation')).toHaveValue('')
  await expect(dialog.getByLabel('Key')).toHaveValue('')
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  expect(readFileSync(path, 'utf8')).toBe(before)
  await list.getByRole('button', { name: /Free shipping/ }).click()
  await dialog.getByLabel('Key').fill('views.checkout.shipping')
  await dialog.getByLabel('Swedish translation').fill('Fri frakt')
  await dialog.getByLabel('Replace text in component').uncheck()
  try {
    await dialog.getByRole('button', { name: 'Create' }).click()
    await expect(dialog).toBeHidden()
    expect(JSON.parse(readFileSync(path, 'utf8')).views.checkout.shipping).toBe('Fri frakt')
    await expect(shipping).toBeVisible()
    const unused = page.getByRole('button', { name: 'views.checkout.shipping' })
    await expect(unused).toHaveCount(0)
    await page.getByRole('button', { name: 'All keys' }).click()
    await expect(unused).toBeVisible()
    await page.getByRole('button', { name: 'Empty cart' }).click()
    await expect(list).toHaveCount(0)
  } finally {
    writeFileSync(path, before)
  }
})

test('reviews a specific JSX change and rejects stale source and catalogs before applying', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'features/checkout/index.tsx'
  const catalog = root + 'shared/i18n/sv.json'
  const polish = root + 'shared/i18n/pl.json'
  const polishBefore = readFileSync(polish, 'utf8')
  const original = readFileSync(file, 'utf8')
  const messages = readFileSync(catalog, 'utf8')
  const dialog = page.getByRole('dialog')
  async function review() {
    await page
      .getByRole('region', { name: 'Hardcoded text' })
      .getByRole('button', { name: /Free shipping/ })
      .click()
    await expect(dialog).toContainText(
      'src/features/checkout/index.tsx:' +
        original.slice(0, original.indexOf('Free shipping')).split('\n').length,
    )
    await dialog.getByLabel('Key').fill('views.checkout.shipping')
    await dialog.getByLabel('Swedish translation').fill('Fri frakt')
    await dialog.getByLabel('Polish translation').fill('Darmowa dostawa')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText('pl.json')
    await expect(dialog).toContainText('Darmowa dostawa')
    await expect(dialog).toContainText('sv.json')
    await expect(dialog).toContainText("<small>{t('views.checkout.shipping')}</small>")
  }
  const apply = dialog.getByRole('button', { name: 'Apply changes' })
  try {
    const response = page.waitForResponse(
      (res) =>
        res.url().endsWith('/api/catalog') && res.request().postDataJSON()?.operation === 'extract',
    )
    await review()
    const preview = await response
    const { token, revision } = await preview.json()
    const tampered = await page.request.post('/api/catalog', {
      headers: { Origin: new URL(page.url()).origin },
      data: {
        ...preview.request().postDataJSON(),
        token,
        revision,
        values: { sv: 'Fri frakt', pl: 'Different value' },
      },
    })
    expect(tampered.status()).toBe(403)
    expect(readFileSync(file, 'utf8')).toBe(original)
    expect(readFileSync(catalog, 'utf8')).toBe(messages)
    writeFileSync(polish, polishBefore + '\n')
    await apply.click()
    await expect(dialog.getByRole('alert')).toContainText(/catalog changed/i)
    expect(readFileSync(file, 'utf8')).toBe(original)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    expect(readFileSync(catalog, 'utf8')).toBe(messages)
    writeFileSync(polish, polishBefore)
    await review()
    writeFileSync(file, original + '\n')
    await apply.click()
    await expect(dialog.getByRole('alert')).toContainText(/source changed/i)
    expect(readFileSync(catalog, 'utf8')).toBe(messages)
    expect(readFileSync(file, 'utf8')).toBe(original + '\n')
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    // Wait for the modified module before restoring it, otherwise the old marker can still match.
    await expect(frame.getByText('Free shipping')).toHaveAttribute(
      'data-i18n-static',
      new RegExp(
        createHash('sha256')
          .update(original + '\n')
          .digest('hex'),
      ),
    )
    writeFileSync(file, original)
    await expect(frame.getByText('Free shipping')).toHaveAttribute(
      'data-i18n-static',
      new RegExp(createHash('sha256').update(original).digest('hex')),
    )
    await review()
    await apply.click()
    await expect(dialog).toBeHidden()
    expect(readFileSync(file, 'utf8')).toBe(
      original.replace('Free shipping', "{t('views.checkout.shipping')}"),
    )
    expect(JSON.parse(readFileSync(catalog, 'utf8')).views.checkout.shipping).toBe('Fri frakt')
    expect(JSON.parse(readFileSync(polish, 'utf8')).views.checkout.shipping).toBe('Darmowa dostawa')
    await expect(frame.getByText('Fri frakt')).toHaveAttribute(
      'data-i18n-key',
      'views.checkout.shipping',
    )
  } finally {
    writeFileSync(file, original)
    writeFileSync(catalog, messages)
    writeFileSync(polish, polishBefore)
  }
})

for (const existing of [false, true]) {
  test(
    'replaces hardcoded text without opening preview using ' +
      (existing ? 'an existing key' : 'a new key'),
    async ({ page }) => {
      const frame = await openCheckout(page)
      const root = 'apps/playground-next/.next-e2e/site/src/'
      const file = root + 'features/checkout/index.tsx'
      const catalog = root + 'shared/i18n/sv.json'
      const original = readFileSync(file, 'utf8')
      const messages = readFileSync(catalog, 'utf8')
      const key = existing ? 'views.checkout.product' : 'views.checkout.shipping'
      const value = existing ? JSON.parse(messages).views.checkout.product : 'Fri frakt'
      try {
        await page.getByRole('button', { name: 'Inspect translations' }).click()
        await frame.getByText('Free shipping', { exact: true }).click()
        const dialog = page.getByRole('dialog')
        await dialog.getByLabel('Key').fill(key)
        if (existing) {
          await expect(dialog.getByLabel('Swedish translation')).toHaveValue(value)
          await expect(dialog.getByLabel('Swedish translation')).toHaveAttribute('readonly', '')
        } else await dialog.getByLabel('Swedish translation').fill(value)
        await dialog.getByRole('button', { name: existing ? 'Use existing key' : /Create/ }).click()
        await expect(dialog).toBeHidden()
        expect(readFileSync(file, 'utf8')).toBe(
          original.replace('Free shipping', "{t('" + key + "')}"),
        )
        if (existing) expect(readFileSync(catalog, 'utf8')).toBe(messages)
        else expect(JSON.parse(readFileSync(catalog, 'utf8')).views.checkout.shipping).toBe(value)
        const shipping = frame.locator('small').filter({ hasText: value })
        await expect(shipping).toHaveText(value)
        await expect(shipping).toHaveAttribute('data-i18n-key', key)
      } finally {
        writeFileSync(file, original)
        writeFileSync(catalog, messages)
      }
    },
  )
}

test('creates multiple translations together and keeps both drafts after an ICU error', async ({
  page,
}) => {
  await openCheckout(page)
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const paths = ['sv', 'pl'].map((code) => dir + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Add key' }).click()
  await dialog.getByLabel('Key').fill('views.checkout.delivery')
  await dialog.getByLabel('Swedish translation').fill('Frakt')
  await dialog.getByLabel('Polish translation').fill('{broken')
  const create = dialog.getByRole('button', { name: 'Create', exact: true })
  try {
    await create.click()
    await expect(dialog.getByRole('alert')).toContainText('pl')
    expect(paths.map((path) => readFileSync(path, 'utf8'))).toEqual(original)
    await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Frakt')
    await dialog.getByLabel('Polish translation').fill('Dostawa')
    await create.click()
    await expect(dialog).toBeHidden()
    expect(
      paths.map((path) => JSON.parse(readFileSync(path, 'utf8')).views.checkout.delivery),
    ).toEqual(['Frakt', 'Dostawa'])
    await expect(
      page.getByRole('region', { name: 'Translation inspector' }).getByText('Dostawa'),
    ).toBeVisible()
    await page.getByRole('button', { name: 'All keys' }).click()
    const delivery = page.getByRole('button', { name: 'views.checkout.delivery', exact: true })
    await expect(delivery).toBeVisible()
    await expect(delivery.locator('small')).toHaveCount(0)
  } finally {
    paths.forEach((path, i) => writeFileSync(path, original[i] ?? ''))
  }
})

test('suggests one key segment at a time with the keyboard and pointer', async ({ page }) => {
  await openCheckout(page)
  await page.getByRole('button', { name: 'Add key' }).click()
  const dialog = page.getByRole('dialog')
  const key = dialog.getByLabel('Key', { exact: true })
  const options = dialog.getByRole('option')
  await expect(key).toBeFocused()
  await expect(options).toHaveText(['ui', 'views'], { timeout: 2500 })
  await options.first().click()
  await expect(key).toHaveValue('ui.')
  await expect(options).toHaveText(['checkout', 'common'])
  await key.press('Escape')
  await expect(dialog).toBeVisible()
  await expect(options).toHaveCount(0)
  await key.fill('views')
  await key.press('End')
  await key.press('.')
  await expect(options.filter({ hasText: 'checkout' })).toBeVisible()
  await key.pressSequentially('ch')
  await expect(options).toHaveText(['checkout'])
  await key.press('ArrowDown')
  await key.press('Enter')
  await expect(key).toHaveValue('views.checkout.')
  await expect(options).toHaveText([
    'deliveryDay',
    'discountHint',
    'discountLabel',
    'empty',
    'itemCount',
    'offer',
    'paymentStatus',
    'price',
    'product',
    'title',
  ])
  await key.pressSequentially('ti')
  await expect(options).toHaveText(['title'])
  await options.first().click()
  await expect(key).toHaveValue('views.checkout.title')
  await expect(options).toHaveCount(0)
  await key.fill('')
  await expect(options).toHaveCount(2)
  await key.fill('views.checkout.newLabel')
  await expect(options).toHaveCount(0)
  await key.press('Tab')
  await expect(dialog.getByLabel('Swedish translation')).toBeFocused()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('edits plural branches and previews counts without changing the app until save', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await frame.getByText('1 vara', { exact: true }).click({ timeout: 3000 })
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  const count = inspector.getByRole('spinbutton', { name: 'Preview count' })
  const result = inspector.getByLabel('Formatted message')
  await count.fill('2')
  await expect(result).toHaveText('2 varor')
  await expect(inspector.getByRole('textbox', { name: 'few form' })).toHaveCount(0)
  await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
  await expect(frame.getByText('1 produkt', { exact: true })).toBeVisible()
  await expect(inspector.getByRole('textbox', { name: 'few form' })).toHaveValue('# produkty')
  await count.fill('0')
  await expect(result).toHaveText('Brak produktów')
  await count.fill('22')
  await expect(result).toHaveText('22 produkty')
  await count.fill('12')
  await expect(result).toHaveText('12 produktów')
  await count.fill('1')
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const before = readFileSync(file, 'utf8')
  try {
    await inspector.getByRole('textbox', { name: 'one form' }).fill('# artykuł')
    await expect(result).toHaveText('1 artykuł')
    await expect(frame.getByText('1 produkt', { exact: true })).toBeVisible()
    await inspector.getByRole('button', { name: 'ICU source' }).click()
    await expect(inspector.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
      /one \{# artykuł\}/,
    )
    await inspector.getByRole('button', { name: 'Plural forms' }).click()
    expect(readFileSync(file, 'utf8')).toBe(before)
    await inspector.getByRole('button', { name: 'Save changes' }).click()
    await expect(frame.getByText('1 artykuł', { exact: true })).toBeVisible()
    await inspector.getByRole('button', { name: 'Version history' }).click()
    const history = page.getByRole('dialog', { name: 'Version history' })
    await expect(history.locator('del')).toHaveText('produkt')
    await expect(history.locator('ins')).toHaveText('artykuł')
    await history.getByRole('button', { name: 'Restore as draft' }).click()
    await expect(inspector.getByRole('textbox', { name: 'one form' })).toHaveValue('# produkt')
    expect(readFileSync(file, 'utf8')).toBe(before.replace('# produkt}', '# artykuł}'))
  } finally {
    writeFileSync(file, before)
  }
})

test('creates plural forms from a list and removes an exception without writing ICU', async ({
  page,
}) => {
  await openCheckout(page)
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const paths = ['sv', 'pl'].map((code) => dir + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  const dialog = page.getByRole('dialog')
  await page.getByRole('button', { name: 'Add key' }).click()
  await dialog.getByLabel('Key').fill('views.checkout.books')
  await dialog.getByRole('button', { name: 'Plural forms' }).click({ timeout: 2000 })
  const sv = dialog.getByRole('group', { name: 'Swedish' })
  const pl = dialog.getByRole('group', { name: 'Polish' })
  await sv.getByRole('button', { name: 'Insert number into other' }).click()
  const fallback = sv.getByRole('textbox', { name: 'other form' })
  await expect(fallback).toBeFocused()
  await fallback.pressSequentially(' böcker')
  await sv.getByLabel('Form type').selectOption('one')
  await sv.getByRole('button', { name: 'Add form' }).click()
  await sv.getByRole('textbox', { name: 'one form' }).fill('# bok')
  await pl.getByRole('textbox', { name: 'other form' }).fill('# książek')
  await pl.getByLabel('Form type').selectOption('few')
  await pl.getByRole('button', { name: 'Add form' }).click()
  await pl.getByRole('textbox', { name: 'few form' }).fill('# książki')
  await pl.getByLabel('Form type').selectOption('exact')
  await pl.getByLabel('Exact number').fill('0')
  await pl.getByRole('button', { name: 'Add form' }).click()
  await pl.getByRole('textbox', { name: '=0 form' }).fill('Brak książek')
  await pl.getByLabel('Preview count').fill('0')
  await expect(pl.getByLabel('Formatted message')).toHaveText('Brak książek')
  await pl.getByRole('button', { name: 'Remove =0 form' }).click()
  await expect(pl.getByLabel('Formatted message')).toHaveText('0 książek')
  await dialog.getByRole('button', { name: 'Plain text' }).click()
  await dialog.getByRole('button', { name: 'Plural forms' }).click()
  await expect(pl.getByRole('textbox', { name: 'few form' })).toHaveValue('# książki')
  try {
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(
      paths.map((path) => JSON.parse(readFileSync(path, 'utf8')).views.checkout.books),
    ).toEqual([
      '{count, plural, one {# bok} other {# böcker}}',
      '{count, plural, few {# książki} other {# książek}}',
    ])
  } finally {
    paths.forEach((path, i) => writeFileSync(path, original[i] ?? ''))
  }
})

test('edits Polish plural forms independently of the Swedish preview and retains both drafts', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'views.checkout.itemCount' }).click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  const language = inspector.getByRole('combobox', { name: 'Editing language' })
  const one = inspector.getByRole('textbox', { name: 'one form' })
  const count = inspector.getByRole('spinbutton', { name: 'Preview count' })
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const sv = readFileSync(dir + 'sv.json', 'utf8')
  const pl = readFileSync(dir + 'pl.json', 'utf8')
  await expect(language).toHaveValue('sv', { timeout: 2000 })
  await one.fill('# bok')
  await language.selectOption('pl')
  await expect(inspector.getByText('pl.json', { exact: true })).toBeVisible()
  await expect(one).toHaveValue('# produkt')
  await count.fill('22')
  await inspector.getByRole('textbox', { name: 'few form' }).fill('# książki')
  await expect(inspector.getByText('22 książki', { exact: true })).toBeVisible()
  await language.selectOption('sv')
  await expect(one).toHaveValue('# bok')
  await language.selectOption('pl')
  await expect(count).toHaveValue('22')
  try {
    await inspector.getByRole('button', { name: 'Save changes' }).click()
    await expect(inspector.getByText('Saved', { exact: true })).toBeVisible()
    expect(readFileSync(dir + 'pl.json', 'utf8')).toBe(pl.replace('# produkty}', '# książki}'))
    expect(readFileSync(dir + 'sv.json', 'utf8')).toBe(sv)
    await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
    await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
    await expect(language).toHaveValue('pl')
    await language.selectOption('sv')
    await expect(one).toHaveValue('# bok')
  } finally {
    writeFileSync(dir + 'pl.json', pl)
  }
})

test('inserts typed variables across languages and keeps sample values local', async ({ page }) => {
  await openCheckout(page)
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const paths = ['sv', 'pl'].map((code) => dir + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  await page.getByRole('button', { name: 'Add key' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByLabel('Key').fill('views.checkout.welcome')
  await dialog.getByRole('button', { name: 'Variables', exact: true }).click({ timeout: 2000 })
  for (const [name, type, sample] of [
    ['name', 'text', 'Ada'],
    ['price', 'number', '2.5'],
  ] as const) {
    await dialog.getByRole('textbox', { name: 'Variable name' }).fill(name)
    await dialog.getByLabel('Variable type').selectOption(type)
    await dialog.getByRole('button', { name: 'Add variable' }).click()
    await dialog.getByLabel('Sample for ' + name).fill(sample)
  }
  for (const [language, text] of [
    ['Swedish', 'Hej '],
    ['Polish', 'Cześć '],
  ] as const) {
    const field = dialog.getByLabel(language + ' translation')
    await field.fill(text)
    await dialog.getByRole('button', { name: 'Insert name in ' + language }).click()
    await field.pressSequentially('! ')
    if (language === 'Swedish')
      await dialog.getByRole('button', { name: 'Insert price in Swedish' }).click()
  }
  const create = dialog.getByRole('button', { name: 'Create', exact: true })
  try {
    await create.click()
    await expect(dialog.getByRole('alert')).toContainText('Polish')
    await dialog.getByRole('button', { name: 'Insert price in Polish' }).click()
    await expect(dialog.getByText('Cześć Ada! 2,5', { exact: true })).toBeVisible()
    await create.click()
    await expect(dialog).toBeHidden()
    expect(
      paths.map((path) => JSON.parse(readFileSync(path, 'utf8')).views.checkout.welcome),
    ).toEqual(['Hej {name}! {price, number}', 'Cześć {name}! {price, number}'])
    const inspector = page.getByRole('region', { name: 'Translation inspector' })
    await inspector.getByLabel('Sample for name').fill('Ola')
    await inspector.getByLabel('Sample for price').fill('3.5')
    await expect(inspector.getByText('Hej Ola! 3,5', { exact: true })).toBeVisible()
    await expect(inspector.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  } finally {
    paths.forEach((path, i) => writeFileSync(path, original[i] ?? ''))
  }
})

test('previews checkout price variables without changing or saving application data', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const price = frame.getByText('99 SEK', { exact: true })
  await expect(price).toHaveAttribute('data-i18n-key', 'views.checkout.price', { timeout: 1500 })
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await price.click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await inspector.getByLabel('Sample for amount').fill('13.5')
  await inspector.getByLabel('Sample for currency').fill('EUR')
  await expect(inspector.getByText('13,5 EUR', { exact: true })).toBeVisible()
  await expect(price).toBeVisible()
})

test('shows sample text in one embedded preview only and restores application values', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  const price = frame.locator('[data-i18n-key="views.checkout.price"]')
  await page.getByRole('button', { name: 'views.checkout.price' }).click()
  const show = inspector.getByRole('button', { name: 'Show in app' })
  const reset = inspector.getByRole('button', { name: 'Reset preview' })
  await expect(show).toBeDisabled({ timeout: 2000 })
  await inspector.getByLabel('Sample for amount').fill('13.5')
  await inspector.getByLabel('Sample for currency').fill('EUR')
  await expect(price).toHaveText('99 SEK')
  await show.click()
  await expect(price).toHaveText('13,5 EUR')
  const second = await page.context().newPage()
  try {
    await second.goto('http://localhost:3011/checkout')
    await expect(second.getByText('99 SEK', { exact: true })).toBeVisible()
  } finally {
    await second.close()
  }
  await inspector.getByLabel('Sample for currency').fill('<b>PLN</b>')
  await expect(price).toHaveText('13,5 <b>PLN</b>')
  await expect(price.locator('b')).toHaveCount(0)
  await reset.click()
  await expect(price).toHaveText('99 SEK')
  await expect(inspector.getByRole('button', { name: 'Save changes' })).toBeDisabled()
  await show.click()
  await inspector.getByRole('combobox', { name: 'Editing language' }).selectOption('pl')
  await expect(price).toHaveText('99 SEK')
  await expect(show).toHaveCount(0)
  await page.getByRole('button', { name: 'views.checkout.itemCount' }).click()
  const count = inspector.getByRole('spinbutton', { name: 'Preview count' })
  await count.fill('2')
  await show.click()
  await expect(frame.getByText('2 varor', { exact: true })).toBeVisible()
  await count.fill('0')
  await expect(frame.getByText('Inga varor', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
})

test('ends a live draft preview when saving and never writes the sample count', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const original = readFileSync(file, 'utf8')
  await page.getByRole('button', { name: 'views.checkout.itemCount' }).click()
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await inspector.getByRole('spinbutton', { name: 'Preview count' }).fill('3')
  await inspector.getByRole('textbox', { name: 'other form' }).fill('# böcker')
  await inspector.getByRole('button', { name: 'Show in app' }).click()
  await expect(frame.getByText('3 böcker', { exact: true })).toBeVisible()
  expect(readFileSync(file, 'utf8')).toBe(original)
  try {
    await inspector.getByRole('button', { name: 'Save changes' }).click()
    await expect(inspector.getByText('Saved', { exact: true })).toBeVisible()
    await expect(inspector.getByRole('button', { name: 'Show in app' })).toBeVisible({
      timeout: 2000,
    })
    await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(original.replace('# varor}', '# böcker}'))
  } finally {
    writeFileSync(file, original)
  }
})

test('opens a diagnostic in the affected language and clears it after a fix', async ({ page }) => {
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const before = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, before.replace('{amount, number} {currency}', '{amount, number}'))
    const frame = await openCheckout(page)
    await page.getByRole('button', { name: 'views.checkout.title', exact: true }).click()
    const label = page.getByRole('textbox', { name: 'Translation', exact: true })
    await expect(label).toHaveValue('Din varukorg')
    await label.fill('Min varukorg')
    await page.getByRole('button', { name: 'Diagnostics' }).click({ timeout: 2000 })
    const issues = page.getByRole('region', { name: 'Translation diagnostics' })
    await expect(issues).toContainText('Missing variable: currency')
    await expect(issues).toContainText('Swedish')
    const search = page.getByRole('searchbox')
    await search.fill('title')
    await expect(issues.getByRole('button')).toHaveCount(0)
    await search.fill('price')
    await issues.getByRole('button', { name: /views.checkout.price.*Polish/ }).click()
    const inspector = page.getByRole('region', { name: 'Translation inspector' })
    await expect(inspector.getByText('pl.json', { exact: true })).toBeVisible()
    await expect(frame.getByText('99 SEK', { exact: true })).toBeVisible()
    await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
    const translation = inspector.getByRole('textbox', { name: 'Translation', exact: true })
    await translation.press('End')
    await translation.press('Space')
    await inspector
      .getByRole('button', { name: 'Insert currency in Polish' })
      .click({ timeout: 2000 })
    await expect(translation).toHaveValue('{amount, number} {currency}')
    await inspector.getByRole('button', { name: 'Save changes' }).click()
    await expect(inspector.getByText('Saved', { exact: true })).toBeVisible()
    await search.clear()
    await expect(issues).toContainText('No issues found')
    await inspector.getByText('Drafts (1)', { exact: true }).click()
    await inspector.getByRole('button', { name: 'views.checkout.title · Swedish' }).click()
    await expect(label).toHaveValue('Min varukorg')
    expect(readFileSync(file, 'utf8')).toBe(before)
  } finally {
    writeFileSync(file, before)
  }
})

test('opens the missing locale from diagnostics and rescans after creating it', async ({
  page,
}) => {
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const paths = ['sv', 'pl'].map((code) => dir + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  try {
    await openCheckout(page)
    await page.getByRole('button', { name: 'Add key' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Key').fill('views.checkout.note')
    await dialog.getByLabel('Polish translation').fill('Uwaga')
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
    await page.getByRole('button', { name: 'Diagnostics' }).click()
    const issues = page.getByRole('region', { name: 'Translation diagnostics' })
    await issues
      .getByRole('button', { name: /views.checkout.note.*Swedish.*Missing translation/ })
      .click()
    await expect(dialog.getByLabel('Key')).toHaveValue('views.checkout.note')
    await dialog.getByLabel('Swedish translation').fill('Obs')
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(issues).toContainText('No issues found')
  } finally {
    paths.forEach((path, i) => writeFileSync(path, original[i] ?? ''))
  }
})

test('previews payment options and ordinal delivery days in the app', async ({ page }) => {
  const frame = await openCheckout(page)
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await page.getByRole('button', { name: 'views.checkout.paymentStatus' }).click({ timeout: 2500 })
  const option = inspector.getByRole('combobox', { name: 'Preview option' })
  await option.selectOption('paid')
  await inspector.getByRole('button', { name: 'Show in app' }).click()
  await expect(frame.getByText('Betald', { exact: true })).toBeVisible()
  await option.selectOption('other')
  await expect(frame.getByText('Okänd betalningsstatus', { exact: true })).toBeVisible()
  await inspector.getByRole('textbox', { name: 'paid form' }).fill('Klart')
  await inspector.getByRole('button', { name: 'ICU source' }).click()
  await expect(inspector.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    /paid \{Klart\}/,
  )
  await inspector.getByRole('button', { name: 'Select options' }).click()
  await expect(inspector.getByRole('textbox', { name: 'paid form' })).toHaveValue('Klart')
  await page.getByRole('button', { name: 'views.checkout.deliveryDay' }).click()
  await expect(frame.getByText('Väntar på betalning', { exact: true })).toBeVisible()
  const position = inspector.getByRole('spinbutton', { name: 'Preview position' })
  await position.fill('12')
  await expect(inspector.getByRole('group', { name: 'Formatted message' })).toHaveText(
    'Leverans den 12:e dagen',
  )
  await position.fill('22')
  await inspector.getByRole('button', { name: 'Show in app' }).click()
  await expect(frame.getByText('Leverans den 22:a dagen', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'views.checkout.paymentStatus', exact: true }).click()
  await expect(inspector.getByRole('textbox', { name: 'paid form' })).toHaveValue('Klart')
  await expect(frame.getByText('Leverans den 2:a dagen', { exact: true })).toBeVisible()
})

test('creates select and ordinal templates with separate drafts', async ({ page }) => {
  await openCheckout(page)
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  const dialog = page.getByRole('dialog')
  const swedish = dialog.getByRole('group', { name: 'Swedish' })
  const add = page.getByRole('button', { name: 'Add key' })
  const create = dialog.getByRole('button', { name: 'Create', exact: true })
  try {
    await add.click()
    await dialog.getByLabel('Key').fill('views.checkout.state')
    await dialog.getByRole('button', { name: 'Select options' }).click({ timeout: 2000 })
    await swedish.getByRole('textbox', { name: 'other form' }).fill('Okänd')
    await swedish.getByLabel('Option name').fill('paid')
    await swedish.getByRole('button', { name: 'Add option' }).click()
    await swedish.getByRole('textbox', { name: 'paid form' }).fill('Betald')
    await swedish.getByLabel('Option name').fill('paid')
    await expect(swedish.getByRole('button', { name: 'Add option' })).toBeDisabled()
    await dialog.getByRole('button', { name: 'Ordinal forms' }).click()
    await expect(swedish.getByRole('textbox', { name: 'other form' })).toHaveValue('')
    await dialog.getByRole('button', { name: 'Select options' }).click()
    await create.click()
    await expect(dialog).toBeHidden()
    expect(JSON.parse(readFileSync(file, 'utf8')).views.checkout.state).toBe(
      '{status, select, paid {Betald} other {Okänd}}',
    )
    await add.click()
    await dialog.getByLabel('Key').fill('views.checkout.rank')
    await dialog.getByRole('button', { name: 'Ordinal forms' }).click()
    await swedish.getByRole('textbox', { name: 'other form' }).fill('#:e')
    await swedish.getByLabel('Form type').selectOption('one')
    await swedish.getByRole('button', { name: 'Add form' }).click()
    await swedish.getByRole('textbox', { name: 'one form' }).fill('#:a')
    await create.click()
    await expect(dialog).toBeHidden()
    expect(JSON.parse(readFileSync(file, 'utf8')).views.checkout.rank).toBe(
      '{position, selectordinal, one {#:a} other {#:e}}',
    )
  } finally {
    writeFileSync(file, before)
  }
})

test('pseudolocalizes the embedded route while keeping original catalogs and drafts', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const mode = page.getByRole('combobox', { name: 'Pseudolocalization' })
  const title = frame.getByRole('heading')
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  const editor = inspector.getByRole('textbox', { name: 'Translation' })
  await expect(editor).toHaveValue('Din varukorg')
  await mode.selectOption('accent', { timeout: 2000 })
  await expect(title).toHaveText('Ďïñ ṽåŕüķøŕğ')
  await expect(frame.getByRole('button', { name: 'Ɓéţåļå' })).toHaveCount(2)
  await expect(frame.getByText('99 SEK', { exact: true })).toBeVisible()
  await expect(editor).toHaveValue('Din varukorg')
  await editor.fill('Local draft')
  await mode.selectOption('expand')
  await expect(title).toHaveText(/.{16,}/)
  await mode.selectOption('keys')
  await expect(title).toHaveText('views.checkout.title')
  await expect(frame.getByText('ui.common.pay', { exact: true })).toBeVisible()
  await expect(editor).toHaveValue('Local draft')
  await mode.selectOption('rtl')
  await expect(frame.getByRole('main')).toHaveCSS('direction', 'rtl')
  await expect(title).toHaveText('Din varukorg')
  await mode.selectOption('off')
  await expect(frame.getByRole('main')).toHaveCSS('direction', 'ltr')
  await expect(editor).toHaveValue('Local draft')
  await mode.selectOption('keys')
  await expect(title).toHaveText('views.checkout.title')
  await page.getByRole('button', { name: 'Empty cart' }).click()
  await expect(title).toHaveText('views.checkout.empty')
  await mode.selectOption('off')
  await expect(title).toHaveText('Din varukorg är tom')
})

test('marks only absent or blank messages in the active locale and keeps other tabs original', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const before = readFileSync(file, 'utf8')
  const messages = JSON.parse(before)
  delete messages.ui.common.pay
  messages.views.checkout.title = ' '
  try {
    writeFileSync(file, JSON.stringify(messages))
    const frame = await openCheckout(page)
    await page.getByRole('combobox', { name: 'Pseudolocalization' }).selectOption('missing')
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
    await expect(frame.getByRole('heading')).toHaveText('⟦views.checkout.title⟧')
    await expect(frame.getByRole('button', { name: '⟦ui.common.pay⟧' })).toBeVisible()
    await expect(frame.getByRole('button', { name: 'Zapłać' })).toBeVisible()
    const second = await page.context().newPage()
    try {
      await second.goto('http://localhost:3011/checkout')
      await expect(second.getByRole('heading')).toHaveText('')
    } finally {
      await second.close()
    }
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await frame.getByRole('button', { name: '⟦ui.common.pay⟧' }).click()
    await expect(page.getByRole('button', { name: 'Add Polish translation' })).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(JSON.stringify(messages))
  } finally {
    writeFileSync(file, before)
  }
})

test('compares formatting presets without changing the preview or inspector draft', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
  await editor.fill('Local draft')
  await page.getByRole('button', { name: 'Formats' }).click({ timeout: 2000 })
  const dialog = page.getByRole('dialog', { name: 'Format playground' })
  const preset = dialog.getByLabel('Format preset')
  await preset.selectOption('currency')
  await dialog.getByLabel('Amount').fill('12345.6')
  await dialog.getByLabel('Currency code').fill('USD')
  await expect(dialog.getByLabel('Polish result')).toContainText('345,60')
  await expect(dialog.getByLabel('Swedish result')).toContainText('345,60')
  await dialog.getByLabel('Additional locale').fill('en-US')
  await dialog.getByRole('button', { name: 'Add locale' }).click()
  await expect(dialog.getByLabel('en-US result')).toHaveText('$12,345.60')
  await dialog.getByLabel('Currency code').fill('X')
  await expect(dialog.getByRole('alert')).toBeVisible()
  await expect(dialog.getByText('$12,345.60')).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Reset sample' }).click()
  await expect(dialog.getByLabel('Currency code')).toHaveValue('SEK')
  await preset.selectOption('relative')
  await dialog.getByLabel('Offset').fill('-1')
  await expect(dialog.getByLabel('en-US result')).toHaveText('yesterday')
  await page.setViewportSize({ width: 375, height: 760 })
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  await expect(editor).toHaveValue('Local draft')
  await expect(frame.getByRole('heading')).toHaveText('Din varukorg')
  await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
})

test('inspects a label and placeholder without disrupting keyboard input', async ({ page }) => {
  const frame = await openCheckout(page)
  const inspect = page.getByRole('button', { name: 'Inspect translations' })
  await inspect.click()
  const input = frame.getByRole('textbox', { name: 'Rabattkod' })
  await expect(input).toHaveAttribute('placeholder', 'Ange kod', { timeout: 2000 })
  await input.click()
  await page.keyboard.type('ABC')
  await expect(input).toHaveValue('ABC')
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  await expect(panel.getByText('views.checkout.discountLabel', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Placeholder', exact: true }).click()
  await expect(panel.getByText('views.checkout.discountHint', { exact: true })).toBeVisible()
  await expect(panel.getByRole('textbox', { name: 'Translation', exact: true })).toHaveValue(
    'Ange kod',
  )
  await expect(input).toHaveAttribute('data-studio-selected', '')
  await input.press('End')
  await input.press('D')
  await input.press('Tab')
  await expect(frame.getByRole('button', { name: 'Betala' }).first()).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(inspect).toHaveAttribute('aria-pressed', 'false')
  await expect(input).toHaveValue('ABCD')
  await page.getByRole('button', { name: 'views.checkout.discountHint' }).click()
  await expect(panel.getByRole('button', { name: 'Placeholder', exact: true })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('resolves translated references and attribute keys without matching rendered strings', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await frame.getByRole('heading').evaluate((heading) => {
    heading.id = 'cart-title'
    const img = document.createElement('img')
    img.width = 40
    img.height = 40
    img.alt = 'Example'
    img.title = 'Example'
    img.setAttribute('aria-labelledby', heading.id)
    img.setAttribute('aria-describedby', 'cart-help')
    img.setAttribute('data-i18n-alt', 'views.checkout.product')
    img.setAttribute('data-i18n-title', 'views.checkout.price')
    const help = document.createElement('span')
    help.id = 'cart-help'
    help.hidden = true
    help.dataset.i18nKey = 'views.checkout.deliveryDay'
    document.body.prepend(img, help)
  })
  await frame.getByRole('img', { name: 'Din varukorg' }).click()
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  for (const [label, key] of [
    ['Alternative text', 'product'],
    ['Title', 'price'],
    ['Accessible name', 'title'],
    ['Description', 'deliveryDay'],
  ] as const) {
    await panel.getByRole('button', { name: label, exact: true }).click({ timeout: 2000 })
    await expect(panel.getByText('views.checkout.' + key, { exact: true })).toBeVisible()
  }
})

test('simulates Swedish regional settings across DST independently of Polish translations', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const language = page.getByRole('combobox', { name: 'Preview language' })
  await language.selectOption('pl')
  await expect(frame.getByRole('heading')).toHaveText('Twój koszyk')
  const cookies = await page.context().cookies()
  const simulator = page.getByRole('button', { name: 'Locale simulator' })
  await simulator.click({ timeout: 2000 })
  const dialog = page.getByRole('dialog', { name: 'Locale simulator' })
  await dialog.getByLabel('Regional preset').selectOption('sv-SE')
  await dialog.getByRole('button', { name: 'Apply settings' }).click()
  await expect(frame.locator('time')).toHaveText([/01:30/, /03:30/])
  await expect(frame.locator('strong')).toHaveText('99,00 kr')
  await expect(frame.getByRole('heading')).toHaveText('Twój koszyk')
  await simulator.click()
  await dialog.getByLabel('Formatting locale').selectOption('en-US')
  await dialog.getByLabel('Time zone').selectOption('UTC')
  await dialog.getByLabel('Hour cycle').selectOption('h12')
  await dialog.getByLabel('Currency').selectOption('USD')
  await dialog.getByLabel('Direction').selectOption('rtl')
  await dialog.getByRole('button', { name: 'Apply settings' }).click()
  await expect(frame.locator('main')).toHaveAttribute('dir', 'rtl')
  await expect(frame.locator('strong')).toHaveText('$99.00')
  await expect(frame.locator('time')).toHaveText([/12:30\s*AM/, /1:30\s*AM/])
  await expect(frame.getByRole('heading')).toHaveText('Twój koszyk')
  await simulator.click()
  await dialog.getByRole('button', { name: 'Reset settings' }).click()
  await expect(frame.locator('strong')).toHaveText('99 SEK')
  await expect(frame.locator('time')).toHaveCount(0)
  await expect(language).toHaveValue('pl')
  expect(await page.context().cookies()).toEqual(cookies)
  await language.selectOption('profile')
  await expect(frame.getByRole('heading')).toHaveText('Din varukorg')
})

test('cancels a narrow locale dialog without interrupting inspection or applying changes', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const inspect = page.getByRole('button', { name: 'Inspect translations' })
  await inspect.click()
  await expect(inspect).toHaveAttribute('aria-pressed', 'true')
  await page.setViewportSize({ width: 375, height: 720 })
  const open = page.getByRole('button', { name: 'Locale simulator' })
  await open.click()
  const dialog = page.getByRole('dialog', { name: 'Locale simulator' })
  await dialog.getByLabel('Regional preset').selectOption('ar-EG')
  await expect(dialog.getByLabel('Direction')).toHaveValue('rtl')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await page.keyboard.press('Escape')
  await expect(dialog).toBeHidden()
  await expect(inspect).toHaveAttribute('aria-pressed', 'true', { timeout: 1500 })
  await expect(frame.locator('strong')).toHaveText('99 SEK')
  await open.click()
  await expect(dialog.getByLabel('Direction')).toHaveValue('ltr')
})

test('isolates comparison frames and synchronizes inspection and scrolling in both directions', async ({
  page,
}) => {
  await openCheckout(page)
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await compare.click({ timeout: 2000 })
  const first = page.frameLocator('iframe[title="Preview 1"]')
  const second = page.frameLocator('iframe[title="Preview 2"]')
  await expect(first.getByRole('heading')).toHaveText('Din varukorg')
  await expect(second.getByRole('heading')).toHaveText('Twój koszyk')
  await expect(second.locator('html')).toHaveAttribute('lang', 'pl')
  await first.getByRole('textbox').fill('keep')
  const other = page.getByLabel('Language for preview 2')
  await other.selectOption('sv')
  await expect(second.getByRole('heading')).toHaveText('Din varukorg')
  await other.selectOption('pl')
  await expect(second.getByRole('heading')).toHaveText('Twój koszyk')
  await expect(first.getByRole('textbox')).toHaveValue('keep')
  const inspect = page.getByRole('button', { name: 'Inspect translations' })
  await inspect.click()
  await expect(second.locator('body')).toHaveClass(/inspecting/)
  await second.getByRole('heading').click()
  const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
  await expect(editor).toHaveValue('Twój koszyk')
  await expect(first.getByRole('heading')).toHaveAttribute('data-studio-selected', '')
  await first.getByRole('button', { name: 'Betala' }).first().click()
  await expect(editor).toHaveValue('Betala')
  await expect(second.getByRole('button', { name: 'Zapłać' }).first()).toHaveAttribute(
    'data-studio-selected',
    '',
  )
  await first.getByRole('textbox').press('Escape')
  await expect(second.locator('body')).not.toHaveClass(/inspecting/)
  for (const frame of [first, second])
    await frame.locator('body').evaluate((el) => (el.style.minHeight = '2500px'))
  await first.locator('body').evaluate(() => window.scrollTo(0, 800))
  await expect.poll(() => second.locator('body').evaluate(() => window.scrollY)).toBeCloseTo(800, 0)
  await second.locator('body').evaluate(() => window.scrollTo(0, 250))
  await expect.poll(() => first.locator('body').evaluate(() => window.scrollY)).toBeCloseTo(250, 0)
  await page.getByRole('button', { name: 'Empty cart', exact: true }).click()
  await expect(first.getByRole('heading')).toHaveText('Din varukorg är tom')
  await expect(second.getByRole('heading')).toHaveText('Twój koszyk jest pusty')
  await page.getByLabel('Language for preview 1').selectOption('pl')
  await expect(first.getByRole('heading')).toHaveText('Twój koszyk jest pusty')
  expect((await page.context().cookies()).map((item) => item.name)).not.toContain(
    'i18n-studio-locale',
  )
  await compare.click()
  await expect(page.frameLocator('iframe').getByRole('heading')).toHaveText('Din varukorg är tom')
})

test('keeps the single preview cookie and rejects mismatched comparison selections', async ({
  page,
}) => {
  const checkout = await openCheckout(page)
  await page.getByLabel('Preview language').selectOption('pl')
  await expect(checkout.getByRole('heading')).toHaveText('Twój koszyk')
  const compare = page.getByRole('button', { name: 'Compare languages' })
  await compare.click()
  const first = page.frameLocator('iframe[title="Preview 1"]')
  const second = page.frameLocator('iframe[title="Preview 2"]')
  await expect(first.getByRole('heading')).toHaveText('Twój koszyk')
  await expect(second.getByRole('heading')).toHaveText('Din varukorg')
  await page.getByRole('button', { name: 'views.checkout.title' }).click()
  await expect(second.getByRole('heading')).toHaveAttribute('data-studio-selected', '')
  const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
  await expect(editor).toHaveValue('Twój koszyk')
  await second
    .locator('body')
    .evaluate(() =>
      window.parent.postMessage(
        { type: 'i18n:select', locale: 'pl', key: 'ui.common.pay', values: { pl: 'Wrong' } },
        'http://localhost:4411',
      ),
    )
  await page.getByLabel('Language for preview 2').selectOption('pl')
  await expect(second.getByRole('heading')).toHaveText('Twój koszyk')
  await expect(editor).toHaveValue('Twój koszyk')
  await page.setViewportSize({ width: 375, height: 760 })
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(375)
  await compare.click()
  await expect(page.getByLabel('Preview language')).toHaveValue('pl')
  await expect(checkout.getByRole('heading')).toHaveText('Twój koszyk')
})

test('starts with a pair and expands to a grid on demand for larger catalogs', async ({ page }) => {
  await page.addInitScript(() => {
    if (window !== window.top) return
    const observer = new MutationObserver(() => {
      const data = document.getElementById('studio-project')
      if (!data?.textContent) return
      observer.disconnect()
      const config = JSON.parse(data.textContent)
      Object.assign(config.languages, { en: 'English', de: 'German', fr: 'French' })
      data.textContent = JSON.stringify(config)
    })
    observer.observe(document, { childList: true, subtree: true })
  })
  await openCheckout(page)
  await page.getByRole('button', { name: 'Compare languages' }).click()
  await expect(page.locator('iframe')).toHaveCount(2, { timeout: 1500 })
  const grid = page.getByRole('button', { name: 'Grid layout' })
  await grid.click()
  await expect(page.locator('iframe')).toHaveCount(4)
  await page.getByLabel('Language for preview 4').selectOption('sv')
  await expect(page.frameLocator('iframe[title="Preview 4"]').getByRole('heading')).toHaveText(
    'Din varukorg',
  )
  await grid.click()
  await expect(page.locator('iframe')).toHaveCount(2)
})

test('copies translation memory into an independent key without replacing a typed draft', async ({
  page,
}) => {
  await openCheckout(page)
  const files = ['sv', 'pl'].map(
    (code) => 'apps/playground-next/.next-e2e/site/src/shared/i18n/' + code + '.json',
  )
  const original = files.map((file) => readFileSync(file, 'utf8'))
  try {
    await page.getByRole('button', { name: 'Add key' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Key', { exact: true }).fill('views.checkout.newPay')
    await dialog.getByLabel('Swedish translation').fill('Betala nu')
    const memory = dialog.getByRole('region', { name: 'Translation memory' })
    const hit = memory.getByRole('group', { name: 'ui.common.pay' })
    await expect(hit).toBeVisible({ timeout: 2000 })
    await expect(hit.getByRole('button', { name: 'Reuse key' })).toHaveCount(0)
    await hit.getByRole('button', { name: 'Copy translations' }).click()
    await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Betala nu')
    await expect(dialog.getByLabel('Polish translation')).toHaveValue('Zapłać')
    await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue('views.checkout.newPay')
    expect(files.map((file) => readFileSync(file, 'utf8'))).toEqual(original)
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
    files.forEach((file, index) => {
      const catalog = JSON.parse(readFileSync(file, 'utf8'))
      expect(catalog.views.checkout.newPay).toBe(['Betala nu', 'Zapłać'][index])
      delete catalog.views.checkout.newPay
      expect(catalog).toEqual(JSON.parse(original[index] ?? ''))
    })
  } finally {
    original.forEach((text, index) => writeFileSync(files[index] ?? '', text))
  }
})

test('reuses a translation memory key in JSX only after confirmation', async ({ page }) => {
  const frame = await openCheckout(page)
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'features/checkout/index.tsx'
  const source = readFileSync(file, 'utf8')
  const catalogs = () =>
    ['sv', 'pl'].map((code) => readFileSync(root + 'shared/i18n/' + code + '.json', 'utf8'))
  const before = catalogs()
  try {
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await frame.getByText('Free shipping', { exact: true }).click()
    const dialog = page.getByRole('dialog')
    const ideas = dialog.getByRole('region', { name: 'Suggestions for this component' })
    await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue('')
    await ideas
      .getByRole('button', { name: 'views.checkout.freeShipping' })
      .click({ timeout: 3000 })
    await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue(
      'views.checkout.freeShipping',
    )
    await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Free shipping')
    await dialog.getByLabel('Swedish translation').fill('Betala')
    const hit = dialog.getByRole('group', { name: 'ui.common.pay' })
    await expect(ideas).toContainText('Exact match')
    await expect(ideas).toContainText('Betala')
    await ideas.getByRole('button', { name: 'Show usage' }).click({ timeout: 2000 })
    await expect(hit).toContainText('1 direct reference')
    await expect(hit).toContainText('ClientPayment · Button')
    await expect(ideas).toContainText('checkout/index.tsx')
    await hit.getByRole('button', { name: 'Reuse key' }).click({ timeout: 2000 })
    await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue('ui.common.pay')
    await expect(dialog.getByLabel('Polish translation')).toHaveAttribute('readonly', '')
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Use existing key' }).click()
    await expect(dialog).toBeHidden()
    expect(readFileSync(file, 'utf8')).toBe(source.replace('Free shipping', "{t('ui.common.pay')}"))
    expect(catalogs()).toEqual(before)
  } finally {
    writeFileSync(file, source)
  }
})

test('offers translation memory for a missing language using the saved reference', async ({
  page,
}) => {
  await page.route('**/api/catalog', async (route) => {
    if (route.request().postDataJSON().operation !== 'list') return route.continue()
    const response = await route.fetch()
    const rows = await response.json()
    rows.push({ key: 'views.checkout.paymentAction', values: { sv: 'Betala' } })
    await route.fulfill({ response, json: rows })
  })
  await openCheckout(page)
  await page.getByRole('button', { name: 'All keys' }).click()
  await page.getByRole('button', { name: 'views.checkout.paymentAction' }).click()
  await page.getByRole('button', { name: 'Add Polish translation' }).click()
  await page.setViewportSize({ width: 375, height: 760 })
  const dialog = page.getByRole('dialog')
  const hit = dialog.getByRole('group', { name: 'ui.common.pay' })
  await expect(hit).toContainText('Exact match')
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  await hit.getByRole('button', { name: 'Copy translations' }).press('Enter')
  await expect(dialog.getByLabel('Polish translation')).toHaveValue('Zapłać')
  await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue(
    'views.checkout.paymentAction',
  )
  await dialog.getByRole('button', { name: 'Cancel' }).click()
})

test('keeps context, review and terminology outside catalogs and retains a conflicting draft', async ({
  page,
  browser,
  baseURL,
}) => {
  const root = 'apps/playground-next/.next-e2e/site/'
  const path = root + 'i18n-studio.metadata.json'
  const before = existsSync(path) ? readFileSync(path, 'utf8') : null
  const catalogs = () =>
    ['sv', 'pl'].map((code) => readFileSync(root + 'src/shared/i18n/' + code + '.json', 'utf8'))
  const original = catalogs()
  const other = await browser.newPage({ baseURL: String(baseURL) })
  async function edit(tab: Page) {
    await openCheckout(tab)
    await tab.getByRole('button', { name: 'ui.checkout.pay' }).click()
    await tab.getByRole('button', { name: 'Context & glossary' }).click({ timeout: 2500 })
    return tab.getByRole('dialog', { name: 'Context & glossary' })
  }
  try {
    const dialog = await edit(page)
    const stale = await edit(other)
    await stale.getByLabel('Description').fill('Keep my draft')
    await dialog.getByLabel('Description').fill('Confirm the order')
    await dialog.getByLabel('Usage').fill('Checkout footer')
    await dialog.getByLabel('Tone').fill('Formal')
    await dialog.getByLabel('Character limit').fill('5')
    await dialog.getByLabel('Review status').selectOption('Approved')
    await dialog.getByRole('button', { name: 'Add term' }).click()
    await dialog.getByLabel('Avoid').fill('Köp')
    await dialog.getByLabel('Preferred term').fill('Betala')
    await page.setViewportSize({ width: 375, height: 760 })
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await dialog.getByRole('button', { name: 'Save metadata' }).click()
    await expect(dialog).toBeHidden()
    await expect(page.getByText('Confirm the order', { exact: true })).toBeVisible()
    await expect(page.getByText(/6 \/ 5 characters/)).toBeVisible()
    await expect(page.getByText('Approved', { exact: true })).toBeVisible()
    await stale.getByRole('button', { name: 'Save metadata' }).click()
    await expect(stale.getByRole('alert')).toContainText('changed')
    await expect(stale.getByLabel('Description')).toHaveValue('Keep my draft')
    await stale.getByRole('button', { name: 'Discard draft and reload' }).click()
    await expect(stale.getByLabel('Description')).toHaveValue('Confirm the order')
    await stale.getByRole('button', { name: 'Cancel' }).click()
    await expect(other.getByText('Confirm the order', { exact: true })).toBeVisible({
      timeout: 1500,
    })
    await page.getByRole('button', { name: 'Context & glossary' }).click()
    await expect(dialog.getByText('Betala', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await page.getByRole('button', { name: 'ui.common.pay' }).click()
    await page.getByRole('textbox', { name: 'Translation', exact: true }).fill('Köp nu')
    await expect(page.getByText('Use “Betala” instead of “Köp”.')).toBeVisible()
    await page.getByRole('textbox', { name: 'Translation', exact: true }).fill('Betala')
    await expect(page.getByText('Use “Betala” instead of “Köp”.')).toHaveCount(0)
    expect(catalogs()).toEqual(original)
    expect(readFileSync(path, 'utf8')).toContain('Checkout footer')
    const request = { operation: 'metadata', key: 'ui.checkout.pay', locale: 'sv' }
    const headers = { Origin: String(baseURL) }
    const response = await page.request.post('/api/catalog', { headers, data: request })
    const session = await response.json()
    const tampered = await page.request.post('/api/catalog', {
      headers,
      data: { ...request, ...session, key: 'ui.common.pay' },
    })
    expect(tampered.status()).toBe(403)
  } finally {
    await other.close()
    if (before !== null) writeFileSync(path, before)
    else if (existsSync(path)) unlinkSync(path)
  }
})

test('refreshes shared context when returning to an unsaved plural translation @a11y', async ({
  page,
}) => {
  const path = 'apps/playground-next/.next-e2e/site/i18n-studio.metadata.json'
  const before = existsSync(path) ? readFileSync(path, 'utf8') : null
  try {
    await openCheckout(page)
    await page.getByRole('button', { name: 'views.checkout.itemCount' }).click()
    const inspector = page.getByRole('region', { name: 'Translation inspector' })
    const language = inspector.getByRole('combobox', { name: 'Editing language' })
    const edit = inspector.getByRole('button', { name: 'Context & glossary' })
    const one = inspector.getByRole('textbox', { name: 'one form' })
    await expect(edit).toBeVisible()
    await one.fill('# bok')
    await language.selectOption('pl')
    await edit.click()
    const dialog = page.getByRole('dialog', { name: 'Context & glossary' })
    await dialog.getByLabel('Description').fill('Number of products in the cart')
    await dialog.getByLabel('Review status').selectOption('Approved')
    await dialog.getByRole('button', { name: 'Save metadata' }).click()
    await expect(dialog).toBeHidden()
    await language.selectOption('sv')
    await expect(one).toHaveValue('# bok')
    await expect(
      inspector.getByText('Number of products in the cart').filter({ visible: true }),
    ).toBeVisible({ timeout: 2000 })
    await edit.click()
    await expect(dialog.getByLabel('Review status')).toBeDisabled()
    await expect(dialog.getByLabel('Review status')).toHaveValue('Unreviewed')
    await checkAccessibility(page, 'Context and glossary')
    await dialog.getByRole('button', { name: 'Cancel' }).press('Enter')
    await expect(edit).toBeFocused({ timeout: 1500 })
  } finally {
    if (before !== null) writeFileSync(path, before)
    else if (existsSync(path)) unlinkSync(path)
  }
})

test('reorders rich text safely and keeps the checkout renderer in charge of the link', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(path, 'utf8')
  try {
    const link = frame.getByRole('link', { name: 'Rabattkod' })
    await expect(link).toHaveAttribute('href', '#discount', { timeout: 2000 })
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await link.click()
    const panel = page.getByRole('region', { name: 'Translation inspector' })
    await expect(panel.getByText('views.checkout.offer', { exact: true })).toBeVisible()
    await panel.getByLabel('Sample for shop').fill('<img src=x>')
    const preview = panel.getByRole('group', { name: 'Rich text preview' })
    await expect(preview).toContainText('<img src=x>')
    await expect(preview.locator('img,a')).toHaveCount(0)
    await panel.getByRole('textbox', { name: 'Text in link' }).fill('Din kod')
    await panel.getByRole('button', { name: 'Move link down' }).press('Enter')
    await expect(panel.getByRole('button', { name: 'Move link down' })).toBeFocused({
      timeout: 800,
    })
    await panel.getByRole('button', { name: 'Move link down' }).click()
    await panel.getByRole('button', { name: 'Move shop up' }).click()
    await panel.getByRole('button', { name: 'ICU source' }).click()
    const editor = panel.getByRole('textbox', { name: 'Translation', exact: true })
    const updated = ' · <strong>10 % rabatt</strong><link>Din kod</link>{shop} · '
    await expect(editor).toHaveValue(updated)
    await editor.fill('<script>Bad</script>')
    await expect(panel.getByRole('alert')).toContainText('Unknown tag')
    await expect(panel.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await editor.fill('<link>Broken')
    await expect(panel.getByRole('alert')).toContainText('Invalid ICU')
    expect(readFileSync(path, 'utf8')).toBe(before)
    await editor.fill(updated)
    await panel.getByRole('button', { name: 'Rich text', exact: true }).click()
    await panel.getByRole('combobox', { name: 'Editing language' }).selectOption('pl')
    await expect(panel.getByRole('textbox', { name: 'Text in link' })).toHaveValue('Kod rabatowy')
    await panel.getByRole('combobox', { name: 'Editing language' }).selectOption('sv')
    await expect(panel.getByRole('textbox', { name: 'Text in link' })).toHaveValue('Din kod')
    await panel.getByRole('button', { name: 'Save changes' }).click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    expect(JSON.parse(readFileSync(path, 'utf8')).views.checkout.offer).toBe(updated)
    await expect(frame.getByRole('link', { name: 'Din kod' })).toHaveAttribute('href', '#discount')
  } finally {
    writeFileSync(path, before)
  }
})

test('rejects unknown renderers in a signed rich text edit', async ({ request, baseURL }) => {
  const headers = { Origin: String(baseURL) }
  const input = { locale: 'sv', key: 'views.checkout.offer' }
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(path, 'utf8')
  try {
    const read = await request.post('/api/catalog', { headers, data: input })
    expect(read.ok()).toBe(true)
    const entry = await read.json()
    const write = await request.post('/api/catalog', {
      headers,
      data: { ...input, ...entry, value: entry.value.replaceAll('strong', 'unknown') },
    })
    expect(write.status()).toBe(422)
    expect((await write.json()).error).toContain('Unknown tag')
    expect(readFileSync(path, 'utf8')).toBe(before)
  } finally {
    writeFileSync(path, before)
  }
})

test('edits plain labels across languages and tracks unsaved drafts independently', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'ui.checkout.pay' }).click()
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const editor = panel.getByRole('textbox', { name: 'Translation', exact: true })
  const language = panel.getByRole('combobox', { name: 'Editing language' })
  await expect(editor).toHaveValue('Betala')
  await page.setViewportSize({ width: 375, height: 740 })
  await expect(language).toHaveValue('sv')
  await editor.fill('Betala nu')
  await language.selectOption('pl')
  await expect(editor).toHaveValue('Zapłać')
  await expect(panel.getByText('Unsaved changes in Swedish', { exact: true })).toBeVisible()
  await editor.fill('Zapłać teraz')
  await expect(panel.getByText('Unsaved changes in Swedish, Polish', { exact: true })).toBeVisible()
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
  const dir = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const pl = readFileSync(dir + 'pl.json', 'utf8')
  const sv = readFileSync(dir + 'sv.json', 'utf8')
  try {
    await panel.getByRole('button', { name: 'Save changes' }).click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    await expect(panel.getByText('Unsaved changes in Swedish', { exact: true })).toBeVisible()
    expect(JSON.parse(readFileSync(dir + 'pl.json', 'utf8')).ui.checkout.pay).toBe('Zapłać teraz')
    expect(readFileSync(dir + 'sv.json', 'utf8')).toBe(sv)
    await expect(frame.getByRole('button', { name: 'Betala', exact: true })).toHaveCount(2)
    await language.selectOption('sv')
    await expect(editor).toHaveValue('Betala nu')
    await editor.fill('Betala')
    await expect(panel.getByText(/Unsaved changes in/)).toHaveCount(0)
  } finally {
    writeFileSync(dir + 'pl.json', pl)
  }
})

test('keeps drafts across keys and preview languages and protects the original revision', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const text = panel.getByRole('textbox', { name: 'Translation', exact: true })
  const language = page.getByRole('combobox', { name: 'Preview language' })
  const title = page.getByRole('button', { name: 'views.checkout.title', exact: true })
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  const guarded = () =>
    page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })))
  await title.click()
  await expect(text).toHaveValue('Din varukorg')
  expect(await guarded()).toBe(false)
  await text.fill('Min varukorg')
  await page.getByRole('button', { name: 'ui.checkout.pay', exact: true }).click()
  await expect(text).toHaveValue('Betala')
  await title.click()
  await expect(text).toHaveValue('Min varukorg', { timeout: 1500 })
  expect(await guarded()).toBe(true)
  await language.selectOption('pl')
  await expect(text).toHaveValue('Twój koszyk')
  await text.fill('Mój koszyk')
  const inspect = page.getByRole('button', { name: 'Inspect translations' })
  if ((await inspect.getAttribute('aria-pressed')) === 'false') await inspect.click()
  await expect(inspect).toHaveAttribute('aria-pressed', 'true')
  await frame.getByRole('button', { name: 'Zapłać' }).first().click()
  await expect(text).toHaveValue('Zapłać')
  await panel.getByText('Drafts (2)', { exact: true }).click()
  await panel.getByRole('button', { name: 'views.checkout.title · Swedish' }).click()
  await expect(text).toHaveValue('Min varukorg')
  await expect(language).toHaveValue('pl')
  try {
    const external = before.replace('Din varukorg', 'Ny varukorg')
    writeFileSync(file, external)
    await panel.getByRole('button', { name: 'Save changes' }).click()
    await expect(panel.getByRole('alert')).toContainText('changed')
    await expect(text).toHaveValue('Min varukorg')
    expect(readFileSync(file, 'utf8')).toBe(external)
    await panel.getByRole('button', { name: 'Discard draft and reload' }).click()
    await expect(text).toHaveValue('Ny varukorg')
    await expect(panel.getByText('Drafts (1)', { exact: true })).toBeVisible()
    await panel.getByRole('combobox', { name: 'Editing language' }).selectOption('pl')
    await expect(text).toHaveValue('Mój koszyk')
    await text.fill('Twój koszyk')
    await expect(panel.getByText(/^Drafts \(/)).toHaveCount(0)
    expect(await guarded()).toBe(false)
  } finally {
    writeFileSync(file, before)
  }
})

test('retains a label draft while inspecting the placeholder on the same input', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await frame.getByRole('textbox', { name: 'Rabattkod' }).click()
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const text = panel.getByRole('textbox', { name: 'Translation', exact: true })
  await expect(text).toHaveValue('Rabattkod')
  await text.fill('Min rabattkod')
  await panel.getByRole('button', { name: 'Placeholder', exact: true }).click()
  await expect(text).toHaveValue('Ange kod')
  await panel.getByRole('button', { name: 'Label', exact: true }).click()
  await expect(text).toHaveValue('Min rabattkod', { timeout: 1500 })
})

test('saves two drafts in the same catalog without losing either edit', async ({ page }) => {
  await openCheckout(page)
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const text = panel.getByRole('textbox', { name: 'Translation', exact: true })
  const save = panel.getByRole('button', { name: 'Save changes' })
  await page.getByRole('button', { name: 'views.checkout.title', exact: true }).click()
  await expect(text).toHaveValue('Din varukorg')
  await text.fill('Min varukorg')
  await page.getByRole('button', { name: 'ui.checkout.pay', exact: true }).click()
  await expect(text).toHaveValue('Betala')
  await text.fill('Betala nu')
  try {
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    await panel.getByText('Drafts (1)', { exact: true }).click()
    await panel.getByRole('button', { name: 'views.checkout.title · Swedish' }).click()
    await expect(text).toHaveValue('Min varukorg')
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved', { timeout: 2000 })
    await expect(panel.getByText(/^Drafts \(/)).toHaveCount(0)
    const catalog = JSON.parse(readFileSync(file, 'utf8'))
    expect(catalog.views.checkout.title).toBe('Min varukorg')
    expect(catalog.ui.checkout.pay).toBe('Betala nu')
  } finally {
    writeFileSync(file, before)
  }
})

test('compares a conflicting translation and checks the reviewed revision again on save @a11y', async ({
  page,
}) => {
  await openCheckout(page)
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const text = panel.getByRole('textbox', { name: 'Translation', exact: true })
  const save = panel.getByRole('button', { name: 'Save changes' })
  const compare = panel.getByRole('button', { name: 'Compare versions' })
  const dialog = page.getByRole('dialog', { name: 'Compare versions' })
  const result = dialog.getByRole('textbox', { name: 'Merged translation' })
  const apply = dialog.getByRole('button', { name: 'Apply to editor' })
  await page.getByRole('button', { name: 'views.checkout.title', exact: true }).click()
  await expect(text).toHaveValue('Din varukorg')
  await text.fill('Min varukorg')
  try {
    const external = before.replace('Din varukorg', 'Din nya varukorg')
    writeFileSync(file, external)
    await save.click()
    await expect(panel.getByRole('alert')).toContainText('changed')
    await compare.click()
    const fileVersion = dialog.getByRole('group', { name: 'File version' })
    const draftVersion = dialog.getByRole('group', { name: 'Your draft' })
    await expect(fileVersion).toBeVisible()
    await expect(fileVersion).toHaveText('Din nya varukorg')
    await expect(draftVersion).toHaveText('Min varukorg')
    await expect(fileVersion.locator('del')).toHaveText('Din nya')
    await expect(draftVersion.locator('ins')).toHaveText('Min')
    await expect(result).toHaveValue('Min varukorg')
    await dialog.getByRole('button', { name: 'Use file version' }).click()
    await expect(result).toHaveValue('Din nya varukorg')
    await checkAccessibility(page, 'Compare versions')
    await dialog.getByRole('button', { name: 'Cancel' }).press('Enter')
    await expect.soft(compare).toBeFocused({ timeout: 1500 })
    await compare.press('Enter')
    await result.press('Escape')
    await expect(dialog).toHaveCount(0)
    await expect(text).toHaveValue('Min varukorg')
    await compare.click()
    await result.fill('Min nya varukorg')
    await apply.click()
    await expect(text).toHaveValue('Min nya varukorg')
    expect(readFileSync(file, 'utf8')).toBe(external)
    const newer = before.replace('Din varukorg', 'Din uppdaterade varukorg')
    writeFileSync(file, newer)
    await save.click()
    await compare.click()
    await expect(fileVersion).toHaveText('Din uppdaterade varukorg')
    await expect(result).toHaveValue('Min nya varukorg')
    expect(readFileSync(file, 'utf8')).toBe(newer)
    await page.setViewportSize({ width: 375, height: 740 })
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await result.fill('Min uppdaterade varukorg')
    await apply.click()
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    expect(readFileSync(file, 'utf8')).toBe(
      before.replace('Din varukorg', 'Min uppdaterade varukorg'),
    )
    await expect(panel.getByText(/^Drafts \(/)).toHaveCount(0)
  } finally {
    writeFileSync(file, before)
  }
})

test('keeps the rich text draft on comparison failure and can adopt the file without writing', async ({
  page,
}) => {
  await openCheckout(page)
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const dialog = page.getByRole('dialog', { name: 'Compare versions' })
  await page.getByRole('button', { name: 'views.checkout.offer', exact: true }).click()
  const link = panel.getByRole('textbox', { name: 'Text in link' })
  await link.fill('Min kod')
  try {
    const external = before
      .replace('<link>Rabattkod</link>', '<link>Ny kod</link>')
      .replace(' · {shop}', '')
    writeFileSync(file, external)
    await panel.getByRole('button', { name: 'Save changes' }).click()
    await expect(panel.getByRole('alert')).toContainText('changed')
    let fail = true
    await page.route('**/api/catalog', async (route) => {
      const body = route.request().postDataJSON()
      if (fail && body.operation === 'edit' && !('value' in body)) {
        fail = false
        return route.fulfill({
          status: 500,
          json: { error: 'Cannot read the latest translation.' },
        })
      }
      await route.continue()
    })
    await panel.getByRole('button', { name: 'Compare versions' }).click()
    await expect(dialog.getByRole('alert')).toContainText('Cannot read')
    await dialog.getByRole('button', { name: 'Retry' }).click()
    await expect(dialog.getByRole('textbox', { name: 'Merged translation' })).toHaveValue(/Min kod/)
    await dialog.getByRole('button', { name: 'Use file version' }).click()
    await dialog.getByRole('button', { name: 'Apply to editor' }).click()
    await expect(link).toHaveValue('Ny kod')
    await expect(panel.getByRole('button', { name: 'Save changes' })).toBeDisabled()
    await expect(panel.getByText(/^Drafts \(/)).toHaveCount(0)
    expect(readFileSync(file, 'utf8')).toBe(external)
  } finally {
    writeFileSync(file, before)
  }
})

test('undoes saves per key and language and restores a historical version as a draft @a11y', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const text = panel.getByRole('textbox', { name: 'Translation', exact: true })
  const title = page.getByRole('button', { name: 'views.checkout.title', exact: true })
  const save = panel.getByRole('button', { name: 'Save changes' })
  const undo = panel.getByRole('button', { name: 'Undo save' })
  const history = panel.getByRole('button', { name: 'Version history' })
  const language = panel.getByRole('combobox', { name: 'Editing language' })
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(path, 'utf8')
  try {
    await title.click()
    await expect(text).toHaveValue('Din varukorg')
    await text.fill('Min varukorg')
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    await expect(undo).toBeEnabled()
    await text.fill('Vår varukorg')
    await expect(undo).toBeDisabled()
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    await language.selectOption('pl')
    await expect(text).toHaveValue('Twój koszyk')
    await expect(history).toHaveCount(0)
    await page.getByRole('button', { name: 'ui.checkout.pay', exact: true }).click()
    await expect(text).toHaveValue('Betala')
    await expect(history).toHaveCount(0)
    await title.click()
    await expect(text).toHaveValue('Vår varukorg')
    await undo.click()
    await expect(panel.getByRole('status')).toHaveText('Save undone')
    await expect(text).toHaveValue('Min varukorg')
    expect(readFileSync(path, 'utf8')).toBe(before.replace('Din varukorg', 'Min varukorg'))
    await undo.click()
    await expect(frame.getByRole('heading')).toHaveText('Din varukorg')
    await expect(text).toHaveValue('Din varukorg')
    await expect(undo).toBeDisabled()
    expect(readFileSync(path, 'utf8')).toBe(before)
    await text.fill('Mitt utkast')
    await history.click()
    const dialog = page.getByRole('dialog', { name: 'Version history' })
    const restore = dialog
      .getByRole('listitem')
      .filter({ hasText: 'Vår varukorg' })
      .getByRole('button', { name: 'Restore as draft' })
    await expect(restore).toBeDisabled()
    const older = dialog.getByRole('listitem').filter({ hasText: 'Vår varukorg' })
    await older.getByRole('button', { name: 'Compare', exact: true }).click()
    await expect(older.locator('del')).toHaveText('Vår')
    await expect(dialog.locator('ins')).toHaveText('Din')
    await expect(restore).toBeDisabled()
    await checkAccessibility(page, 'Version history')
    await dialog.getByRole('button', { name: 'Close', exact: true }).press('Enter')
    await expect.soft(history).toBeFocused({ timeout: 1500 })
    await history.press('Enter')
    await expect(dialog).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(text).toHaveValue('Mitt utkast')
    await text.fill('Din varukorg')
    await history.click()
    await page.setViewportSize({ width: 375, height: 740 })
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    await restore.click()
    await expect(text).toHaveValue('Vår varukorg')
    await expect(save).toBeEnabled()
    expect(readFileSync(path, 'utf8')).toBe(before)
  } finally {
    writeFileSync(path, before)
  }
})

test('keeps an undo as a draft when the catalog changed externally', async ({ page }) => {
  await openCheckout(page)
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  const link = panel.getByRole('textbox', { name: 'Text in link' })
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const before = readFileSync(path, 'utf8')
  try {
    await page.getByRole('button', { name: 'views.checkout.offer', exact: true }).click()
    await link.fill('Min kod')
    await panel.getByRole('button', { name: 'Save changes' }).click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    const external = before.replace('<link>Rabattkod</link>', '<link>Ny kod</link>')
    writeFileSync(path, external)
    await panel.getByRole('button', { name: 'Undo save' }).click()
    await expect(panel.getByRole('alert')).toContainText('changed')
    await expect(link).toHaveValue('Rabattkod')
    expect(readFileSync(path, 'utf8')).toBe(external)
    await panel.getByRole('button', { name: 'Compare versions' }).click()
    const dialog = page.getByRole('dialog', { name: 'Compare versions' })
    await expect(dialog.getByRole('textbox')).toHaveValue(/Rabattkod/)
    await dialog.getByRole('button', { name: 'Use file version' }).click()
    await dialog.getByRole('button', { name: 'Apply to editor' }).click()
    await expect(link).toHaveValue('Ny kod')
    await expect(panel.getByRole('button', { name: 'Undo save' })).toBeDisabled()
    await panel.getByRole('button', { name: 'Version history' }).click()
    await expect(
      page.getByRole('dialog', { name: 'Version history' }).getByRole('listitem'),
    ).toHaveCount(1)
  } finally {
    writeFileSync(path, before)
  }
})

test('merges separate plural edits and resolves each overlapping form before saving', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const path = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const before = readFileSync(path, 'utf8')
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  await page.getByRole('button', { name: 'views.checkout.itemCount', exact: true }).click()
  await panel.getByRole('combobox', { name: 'Editing language' }).selectOption('pl')
  const field = (name: string) => panel.getByRole('textbox', { name: name + ' form', exact: true })
  const save = panel.getByRole('button', { name: 'Save changes' })
  const compare = panel.getByRole('button', { name: 'Compare versions' })
  const dialog = page.getByRole('dialog', { name: 'Compare versions' })
  const result = dialog.getByRole('textbox', { name: 'Merged translation' })
  const apply = dialog.getByRole('button', { name: 'Apply to editor' })
  const preview = dialog.getByRole('group', { name: 'Merged preview' })
  const formatted = preview.getByRole('group', { name: 'Formatted message' })
  const sample = (value: number) =>
    preview.getByRole('button', { name: String(value), exact: true }).click()
  try {
    await field('few').fill('# książki')
    const file = before.replace('# produkt}', '# artykuł}')
    writeFileSync(path, file)
    await save.click()
    await compare.click()
    await expect(result).toHaveValue(/one \{# artykuł\} few \{# książki\}/)
    const all = preview.getByRole('table', { name: 'All forms' })
    await expect(all.getByRole('cell', { name: '1 artykuł', exact: true })).toBeVisible()
    await expect(all.getByRole('cell', { name: '2 książki', exact: true })).toBeVisible()
    await expect(all.getByRole('cell', { name: '1,5 produktu', exact: true })).toBeVisible()
    await expect(formatted).toHaveText('1 artykuł')
    await sample(0)
    await expect(formatted).toHaveText('Brak produktów')
    await sample(2)
    await expect(formatted).toHaveText('2 książki')
    await sample(5)
    await expect(formatted).toHaveText('5 produktów')
    await sample(22)
    await expect(formatted).toHaveText('22 książki')
    await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
    await expect(result).toHaveValue(/few \{# książki\}/)
    await apply.click()
    await expect(field('one')).toHaveValue('# artykuł')
    expect(readFileSync(path, 'utf8')).toBe(file)
    await field('one').fill('# książka')
    await field('other').fill('# książki')
    const updated = file
      .replace('# artykuł}', '# zeszyt}')
      .replace('# produkty}', '# zeszyty}')
      .replace('# produktów}', '# zeszytów}')
    writeFileSync(path, updated)
    await save.click()
    await compare.click()
    await expect(apply).toBeDisabled()
    await page.setViewportSize({ width: 375, height: 740 })
    await expect(formatted).toHaveText('1 książka')
    await expect(preview).toContainText('Unresolved forms use your draft')
    await dialog.getByRole('radio', { name: 'File version for one' }).check()
    await expect(formatted).toHaveText('1 zeszyt')
    await expect(all).toContainText('1 zeszyt')
    await expect(all).toContainText('5 zeszytów')
    await expect(apply).toBeDisabled()
    await dialog.getByRole('button', { name: 'Use draft' }).click()
    await expect(apply).toBeEnabled()
    await dialog.getByRole('button', { name: 'Resume form merge' }).click()
    await expect(dialog.getByRole('radio', { name: 'File version for one' })).toBeChecked()
    await expect(apply).toBeDisabled()
    await dialog.getByRole('radio', { name: 'Your draft for few' }).check()
    await expect(apply).toBeEnabled()
    expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
    const merged = updated.replace('# zeszyty}', '# książki}').replace('# produktu}', '# książki}')
    await expect(result).toHaveValue(JSON.parse(merged).views.checkout.itemCount)
    await preview.getByRole('spinbutton', { name: 'Preview count' }).fill('12')
    await expect(formatted).toHaveText('12 zeszytów')
    await result.fill('{n, plural, other {# sztuki}}')
    await all.getByRole('button', { name: 'Add few form' }).click()
    await expect(result).toHaveValue('{n, plural, few {# sztuki} other {# sztuki}}')
    await result.fill('{broken')
    await expect(formatted).toHaveCount(0)
    await expect(all).toHaveCount(0)
    await result.fill('{status, select, paid {Zapłacono} other {Oczekiwanie}}')
    await expect(all).toContainText('Zapłacono')
    await expect(all).toContainText('Oczekiwanie')
    await preview.getByRole('combobox', { name: 'Preview option' }).selectOption('paid')
    await expect(formatted).toHaveText('Zapłacono')
    await dialog.getByRole('button', { name: 'Resume form merge' }).click()
    await expect(formatted).toHaveText('12 zeszytów')
    await apply.click()
    expect(readFileSync(path, 'utf8')).toBe(updated)
    await save.click()
    await expect(panel.getByRole('status')).toHaveText('Saved')
    expect(readFileSync(path, 'utf8')).toBe(merged)
  } finally {
    writeFileSync(path, before)
  }
})

test('shows all forms together in the inspector while keeping the active sample independent', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const panel = page.getByRole('region', { name: 'Translation inspector' })
  await page.getByRole('button', { name: 'views.checkout.itemCount', exact: true }).click()
  await panel.getByRole('combobox', { name: 'Editing language' }).selectOption('pl')
  const all = panel.getByRole('table', { name: 'All forms' })
  await expect(all).toBeVisible()
  await expect(all.getByRole('cell')).toHaveText([
    'Brak produktów',
    '1 produkt',
    '2 produkty',
    '5 produktów',
    '1,5 produktu',
  ])
  await panel.getByRole('spinbutton', { name: 'Preview count' }).fill('22')
  await panel.getByRole('textbox', { name: 'one form', exact: true }).fill('# książka')
  await expect(all).toContainText('1 książka')
  await expect(panel.getByRole('group', { name: 'Formatted message' })).toHaveText('22 produkty')
  await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
  await panel.getByRole('button', { name: 'Remove =0 form' }).click()
  await expect(all.getByRole('cell')).toHaveCount(4)
  await expect(all).not.toContainText('Brak produktów')
  await panel.getByRole('button', { name: 'Remove few form' }).click()
  const missing = all.getByRole('row').filter({ hasText: 'few' })
  await expect(missing).toContainText('Uses other')
  await expect(missing).toContainText('2 produktu')
  await expect(all).toContainText('1,5 produktu')
  await missing.getByRole('button', { name: 'Add few form' }).click()
  await expect(panel.getByRole('textbox', { name: 'few form', exact: true })).toHaveValue(
    '# produktu',
  )
  await expect(all).not.toContainText('Uses other')
  await expect(panel.getByRole('spinbutton', { name: 'Preview count' })).toHaveValue('22')
  await expect(frame.getByText('1 vara', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'views.checkout.paymentStatus', exact: true }).click()
  await expect(all.getByRole('cell')).toHaveText([
    'Väntar på betalning',
    'Betald',
    'Betalningen misslyckades',
    'Okänd betalningsstatus',
  ])
  await page.getByRole('button', { name: 'views.checkout.deliveryDay', exact: true }).click()
  await expect(all.getByRole('cell')).toHaveText([
    'Leverans den 1:a dagen',
    'Leverans den 5:e dagen',
  ])
  await page.setViewportSize({ width: 375, height: 740 })
  expect(await panel.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(true)
})

test('excludes hardcoded text from inspection across reloads and restores it', async ({ page }) => {
  const root = 'apps/playground-next/.next-e2e/site/'
  const path = root + 'i18n-studio.metadata.json'
  const before = existsSync(path) ? readFileSync(path, 'utf8') : null
  const snapshot = () =>
    ['src/features/checkout/index.tsx', 'src/shared/i18n/sv.json'].map((file) =>
      readFileSync(root + file, 'utf8'),
    )
  const original = snapshot()
  try {
    const frame = await openCheckout(page)
    const label = frame.getByText('Free shipping', { exact: true })
    const inspect = page.getByRole('button', { name: 'Inspect translations' })
    await inspect.click()
    await label.click()
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Exclude from translation' }).click({ timeout: 4000 })
    await expect(dialog).toBeHidden()
    const list = page.getByRole('region', { name: 'Hardcoded text' })
    await expect(list.getByRole('button', { name: /Free shipping/ })).toHaveCount(0)
    await expect(label).not.toHaveCSS('outline-style', 'dashed')
    await label.click()
    await expect(dialog).toBeHidden()
    await page.reload()
    await expect(label).toBeVisible()
    await inspect.click()
    await list.getByText('Excluded (1)').click()
    await expect(label).not.toHaveCSS('outline-style', 'dashed')
    await list.getByRole('button', { name: 'Restore Free shipping' }).click()
    await expect(label).toHaveCSS('outline-style', 'dashed')
    await label.click()
    await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Free shipping')
    expect(snapshot()).toEqual(original)
  } finally {
    if (before !== null) writeFileSync(path, before)
    else if (existsSync(path)) unlinkSync(path)
  }
})

test('reviews repeated project text and links only the chosen components', async ({ page }) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const files = ['Form', 'Footer'].map((name) => root + name + '.tsx')
  const catalogs = ['sv', 'pl'].map((code) => root + 'shared/i18n/' + code + '.json')
  const original = catalogs.map((path) => readFileSync(path, 'utf8'))
  try {
    writeFileSync(
      files[0]!,
      'export function Form(){return <><button>Skicka</button><label>Skicka</label></>}',
    )
    writeFileSync(files[1]!, 'export function Footer(){return <a href="/">Skicka</a>}')
    await openCheckout(page)
    await page.getByRole('button', { name: 'Find repeated text' }).click({ timeout: 4000 })
    const dialog = page.getByRole('dialog', { name: 'Repeated project text' })
    await expect(dialog.getByRole('button', { name: /Skicka.*3 occurrences/ })).toBeVisible()
    await dialog.getByRole('button', { name: 'Close repeated text' }).click()
    await page.getByRole('button', { name: 'Find repeated text' }).click()
    await expect(dialog.getByText(/Reused analysis for [1-9]/)).toBeVisible()
    await dialog.getByRole('button', { name: /Skicka.*3 occurrences/ }).click()
    await expect(dialog.getByRole('checkbox', { checked: true })).toHaveCount(0)
    await dialog.getByRole('button', { name: 'Select Button (1)' }).click({ timeout: 3000 })
    await expect(dialog.getByRole('checkbox', { name: /Button.*Form/ })).toBeChecked()
    await expect(dialog.getByRole('checkbox', { name: /Label.*Form/ })).not.toBeChecked()

    await dialog.getByRole('checkbox', { name: /Link.*Footer/ }).check()
    await dialog.getByLabel('Shared key').fill('actions.send')
    await dialog.getByLabel('Translation (pl)').fill('Wyślij')
    await dialog.getByRole('button', { name: 'Review 2 occurrences' }).click()
    await expect(dialog.getByText(/const t = useTranslations/)).toHaveCount(2)
    expect(readFileSync(files[0]!, 'utf8')).not.toContain('actions.send')
    await dialog.getByRole('button', { name: 'Apply 2 replacements' }).click()
    await expect(dialog.getByRole('status')).toContainText('actions.send')
    expect(readFileSync(files[0]!, 'utf8')).toContain(
      "<button>{t('actions.send')}</button><label>Skicka</label>",
    )
    expect(readFileSync(files[1]!, 'utf8')).toContain("{t('actions.send')}")
    expect(JSON.parse(readFileSync(catalogs[1]!, 'utf8')).actions.send).toBe('Wyślij')
  } finally {
    files.forEach((file) => {
      if (existsSync(file)) unlinkSync(file)
    })
    catalogs.forEach((file, index) => writeFileSync(file, original[index]!))
  }
})

test('locates the rendered source occurrence and returns to a preserved selection', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/ShippingHint.tsx'
  writeFileSync(file, 'export function ShippingHint(){return <button>Free shipping</button>}')
  try {
    const frame = await openCheckout(page)
    await page
      .getByRole('region', { name: 'Hardcoded text' })
      .getByRole('button', { name: /Free shipping/ })
      .click()
    await page.getByRole('button', { name: 'Find other occurrences' }).click()
    const dialog = page.getByRole('dialog', { name: 'Repeated project text' })
    const box = dialog.getByRole('checkbox', { name: /ShippingHint/ })
    await box.check()
    await dialog.getByRole('button', { name: 'Show in current view' }).click({ timeout: 3000 })
    const shipping = frame.getByText('Free shipping', { exact: true })
    await expect(shipping).toHaveAttribute('data-studio-located', '')
    await dialog.getByRole('button', { name: 'Back to selection' }).click()
    await expect(shipping).not.toHaveAttribute('data-studio-located', '')
    await expect(box).toBeChecked()
    await dialog.getByRole('button', { name: 'Close repeated text' }).click()
    await expect(page.getByRole('dialog', { name: 'Add key' })).toBeVisible()
  } finally {
    unlinkSync(file)
  }
})

test('preserves selected occurrences across pages in live Studio', async ({ page }) => {
  const file = 'apps/playground-next/.next-e2e/site/src/ManyLabels.tsx'
  try {
    writeFileSync(
      file,
      'export function ManyLabels(){return <>' +
        '<button>Check pagination</button>'.repeat(14) +
        '</>}',
    )
    await openCheckout(page)
    await page.getByRole('button', { name: 'Find repeated text' }).click()
    const dialog = page.getByRole('dialog', { name: 'Repeated project text' })
    await dialog.getByLabel('Filter repeated text').fill('Check pagination')
    await dialog.getByRole('button', { name: /Check pagination.*14 occurrences/ }).click()
    const boxes = dialog.getByRole('checkbox')
    await expect(boxes).toHaveCount(12)
    await boxes.first().check()
    await dialog.getByRole('button', { name: 'Next occurrences' }).click()
    await expect(boxes).toHaveCount(2)
    await boxes.last().check()
    await dialog.getByRole('button', { name: 'Previous occurrences' }).click()
    await expect(boxes.first()).toBeChecked()
    await expect(dialog.getByText(/2 of 14 selected/)).toBeVisible()
  } finally {
    if (existsSync(file)) unlinkSync(file)
  }
})

test('reviews 2000 selected buttons in live Studio without writing the source', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/LargeBatch.tsx'
  const source =
    "import { useTranslations } from 'next-intl'\nexport function LargeBatch(){const t=useTranslations();return <>" +
    '<button>Skicka nu</button>'.repeat(2000) +
    '</>}'
  try {
    writeFileSync(file, source)
    await openCheckout(page)
    await page.getByRole('button', { name: 'Find repeated text' }).click()
    const dialog = page.getByRole('dialog', { name: 'Repeated project text' })
    await dialog.getByRole('button', { name: /Skicka nu.*2000 occurrences/ }).click()
    await dialog.getByRole('button', { name: 'Select Button (2000)' }).click()
    await dialog.getByLabel('Shared key').fill('actions.sendMany')
    await dialog.getByLabel('Translation (pl)').fill('Wyślij teraz')
    await dialog.getByRole('button', { name: 'Review 2000 occurrences' }).click()
    await expect(dialog.getByRole('button', { name: 'Apply 2000 replacements' })).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(source)
  } finally {
    if (existsSync(file)) unlinkSync(file)
  }
})

test('keeps catalog writes and large selection previews bounded', async ({ page }) => {
  await page.goto('/')
  const statuses = await page.evaluate(async () => {
    const send = async (payload: object) =>
      (
        await fetch('/api/catalog', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        })
      ).status
    const ids = Array.from({ length: 2000 }, () => crypto.randomUUID())
    return [
      await send({ operation: 'projectText', action: 'apply', input: { ids } }),
      await send({
        operation: 'projectText',
        action: 'review',
        input: { ids, values: { pl: 'x'.repeat(65536) } },
      }),
      await send({
        operation: 'projectText',
        action: 'review',
        input: { ids: Array(14).fill(ids).flat() },
      }),
    ]
  })
  expect(statuses).toEqual([400, 400, 400])
})

test('inspects key usages outside the preview and refreshes after source edits', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/UsageProbe.tsx'
  try {
    writeFileSync(
      file,
      "import {useTranslations} from 'next-intl'; export function Probe(){const t=useTranslations('probe'); return [t('absent'),t(status)]}",
    )
    await openCheckout(page)
    await page.getByRole('button', { name: 'Key usage' }).click({ timeout: 3000 })
    const dialog = page.getByRole('dialog', { name: 'Key usage' })
    await dialog.getByRole('button', { name: 'Next keys' }).click()
    await expect(dialog.getByRole('button', { name: 'Previous keys' })).toBeEnabled()
    await dialog.getByLabel('Show results').selectOption('missing')
    await dialog.getByLabel('Filter keys or files').fill('probe.absent')
    await expect(dialog.getByText('probe.absent', { exact: true })).toBeVisible()
    await expect(dialog.getByText(/Missing.*sv.*pl/)).toBeVisible()
    await expect(dialog.getByText(/Probe.*UsageProbe.tsx:1:/)).toBeVisible()
    await dialog.getByLabel('Filter keys or files').clear()
    await dialog.getByLabel('Show results').selectOption('dynamic')
    await expect(dialog.getByText('probe.*', { exact: true })).toBeVisible()
    unlinkSync(file)
    await dialog.getByRole('button', { name: 'Scan again' }).click()
    await expect(dialog.getByRole('button', { name: 'Scan again' })).toBeEnabled()
    await dialog.getByLabel('Show results').selectOption('dynamic')
    await expect(dialog.getByText('probe.*', { exact: true })).toHaveCount(0)
    await dialog.getByLabel('Show results').selectOption('all')
    await dialog.getByLabel('Filter keys or files').fill('probe.absent')
    await expect(dialog.getByText('No matching results.')).toBeVisible()
    await dialog.getByRole('button', { name: 'Close key usage' }).click()
    await expect(dialog).toHaveCount(0)
  } finally {
    if (existsSync(file)) unlinkSync(file)
  }
})

test('reviews a key move and a guarded deletion in live Studio', async ({ page }) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'MutationProbe.tsx'
  const catalogs = ['sv', 'pl'].map((code) => root + 'shared/i18n/' + code + '.json')
  const original = catalogs.map((path) => readFileSync(path, 'utf8'))
  const source =
    "import {useTranslations} from 'next-intl';export function Probe(){const t=useTranslations();return t('probe.start')}"
  try {
    writeFileSync(file, source)
    catalogs.forEach((path, i) =>
      writeFileSync(
        path,
        JSON.stringify({
          ...JSON.parse(original[i]!),
          probe: { start: i ? 'Początek' : 'Start', unused: i ? 'Stary' : 'Gammal' },
        }),
      ),
    )
    await openCheckout(page)
    await page.getByRole('button', { name: 'Key usage' }).click()
    const dialog = page.getByRole('dialog', { name: 'Key usage' })
    const find = async (key: string) => dialog.getByLabel('Filter keys or files').fill(key)
    await find('probe.start')
    await dialog.getByRole('button', { name: 'Manage probe.start' }).click({ timeout: 3000 })
    await expect(dialog.getByRole('button', { name: 'Review deletion' })).toBeDisabled()
    await dialog.getByLabel('New key').fill('actions.begin')
    await dialog.getByRole('button', { name: 'Review move' }).click()
    await expect(dialog.getByText('src/MutationProbe.tsx', { exact: true })).toBeVisible()
    await expect(dialog.locator('del')).toHaveText("'probe.start'")
    await expect(dialog.locator('ins')).toHaveText("'actions.begin'")
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Apply move' }).click()
    await expect(dialog.getByRole('status')).toContainText('actions.begin')
    expect(readFileSync(file, 'utf8')).toContain("t('actions.begin')")
    expect(JSON.parse(readFileSync(catalogs[1]!, 'utf8')).actions.begin).toBe('Początek')
    await find('probe.unused')
    await dialog.getByRole('button', { name: 'Manage probe.unused' }).click()
    await dialog.getByRole('button', { name: 'Review deletion' }).click()
    const deletion = dialog.getByRole('dialog', { name: 'Review deletion' })
    await expect(deletion).toBeVisible({ timeout: 2000 })
    expect(await deletion.evaluate((el) => el.matches(':modal'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(deletion).toBeHidden()
    await dialog.getByRole('button', { name: 'Review deletion' }).click()
    await dialog.getByRole('button', { name: 'Delete key' }).click()
    await expect(dialog.getByRole('status')).toContainText('Deleted probe.unused')
    for (const path of catalogs)
      expect(JSON.parse(readFileSync(path, 'utf8')).probe).toBeUndefined()
  } finally {
    if (existsSync(file)) unlinkSync(file)
    catalogs.forEach((path, i) => writeFileSync(path, original[i]!))
  }
})

test('merges two existing keys with a different choice for each language', async ({ page }) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'MergeProbe.tsx'
  const paths = ['sv', 'pl'].map((code) => root + 'shared/i18n/' + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  const source =
    "import {useTranslations} from 'next-intl';export function Form(){const t=useTranslations('probe');return [t('send'),t('submit')]}"
  try {
    writeFileSync(file, source)
    paths.forEach((path, i) =>
      writeFileSync(
        path,
        JSON.stringify({
          ...JSON.parse(original[i]!),
          probe: i ? { send: 'Wyślij', submit: 'Prześlij' } : { send: 'Skicka', submit: 'Sänd' },
        }),
      ),
    )
    await openCheckout(page)
    await page.getByRole('button', { name: 'Key usage' }).click()
    const dialog = page.getByRole('dialog', { name: 'Key usage' })
    await dialog.getByLabel('Filter keys or files').fill('probe.send')
    await dialog.getByRole('button', { name: 'Manage probe.send' }).click()
    await dialog.getByRole('button', { name: 'Merge into existing key' }).click({ timeout: 3000 })
    await dialog.getByLabel('Destination key').fill('probe.submit')
    await dialog.getByRole('button', { name: 'Compare keys' }).click()
    await dialog.getByRole('button', { name: 'Cancel merge' }).click()
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Merge into existing key' }).click()
    await dialog.getByLabel('Destination key').fill('probe.submit')
    await dialog.getByRole('button', { name: 'Compare keys' }).click()
    const review = dialog.getByRole('button', { name: 'Review merge' })
    await expect(review).toBeDisabled()
    await dialog.getByRole('radio', { name: /Skicka/ }).check()
    await expect(review).toBeDisabled()
    await dialog.getByRole('radio', { name: /Prześlij/ }).check()
    await review.click()
    await expect(dialog.getByText('src/MergeProbe.tsx', { exact: true })).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Back to editing' }).click()
    await expect(dialog.getByRole('radio', { name: /Prześlij/ })).toBeChecked()
    await review.click()
    await dialog.getByRole('button', { name: 'Apply merge' }).click()
    await expect(dialog.getByRole('status')).toContainText('Merged probe.send into probe.submit')
    expect(readFileSync(file, 'utf8')).toContain("t('submit'),t('submit')")
    expect(JSON.parse(readFileSync(paths[0]!, 'utf8')).probe).toEqual({ submit: 'Skicka' })
    expect(JSON.parse(readFileSync(paths[1]!, 'utf8')).probe).toEqual({ submit: 'Prześlij' })
  } finally {
    if (existsSync(file)) unlinkSync(file)
    paths.forEach((path, i) => writeFileSync(path, original[i]!))
  }
})

test('splits three of fifteen usages across pages after explicit review', async ({ page }) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'SplitProbe.tsx'
  const paths = ['sv', 'pl'].map((code) => root + 'shared/i18n/' + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  const calls = Array.from({ length: 15 }, () => "t('send')")
  const component = (items: string[]) =>
    "import {useTranslations} from 'next-intl';export function Form(){const t=useTranslations('probe');return [" +
    items
      .map((item, index) => (index === 14 ? '<button>{' + item + '}</button>' : item))
      .join(',') +
    ']}'
  try {
    writeFileSync(file, component(calls))
    paths.forEach((path, i) =>
      writeFileSync(
        path,
        JSON.stringify({ ...JSON.parse(original[i]!), probe: { send: i ? 'Wyślij' : 'Skicka' } }),
      ),
    )
    await openCheckout(page)
    await page.getByRole('button', { name: 'Key usage' }).click()
    const dialog = page.getByRole('dialog', { name: 'Key usage' })
    await dialog.getByLabel('Filter keys or files').fill('probe.send')
    await dialog.getByRole('button', { name: 'Manage probe.send' }).click()
    await dialog.getByRole('button', { name: 'Split key' }).click({ timeout: 3000 })
    await dialog.getByLabel('New key').fill('probe.confirm')
    const review = dialog.getByRole('button', { name: 'Review split' })
    await expect(review).toBeDisabled()
    const boxes = dialog.getByRole('checkbox', { name: /Form.*SplitProbe.tsx/ })
    await expect(boxes).toHaveCount(12)
    await boxes.nth(1).check()
    await boxes.nth(10).check()
    await dialog.getByLabel('Filter usages').fill('Button')
    await expect(boxes).toHaveCount(1)
    await boxes.first().check()
    await dialog.getByLabel('Filter usages').clear()
    await dialog.getByRole('button', { name: 'Next usages' }).click()
    await expect(boxes.last()).toBeChecked()
    await expect(dialog.getByText('3 of 15 selected')).toBeVisible()
    await review.click()
    await expect(dialog.getByRole('button', { name: 'Apply split' })).toBeVisible()
    await expect(dialog.locator('ins')).toHaveCount(3)
    await dialog.getByRole('button', { name: 'Review files' }).click({ timeout: 3000 })
    const files = dialog.getByLabel('Changed file', { exact: true })
    await expect(files.locator('option')).toHaveCount(3)
    await files.selectOption({ label: 'src/SplitProbe.tsx' })
    await expect(dialog.locator('.file-diff ins')).toContainText("t('confirm')")
    await dialog.getByRole('button', { name: 'Check TypeScript' }).click()
    await expect(dialog.getByText(/Project diagnostics including existing issues/)).toBeVisible({
      timeout: 15000,
    })
    expect(readFileSync(file, 'utf8')).toBe(component(calls))
    await dialog.getByRole('button', { name: 'Back to editing' }).click()
    await expect(boxes.last()).toBeChecked()
    await dialog.getByRole('button', { name: 'Previous usages' }).click()
    await expect(boxes.nth(1)).toBeChecked()
    await review.click()
    await dialog.getByRole('button', { name: 'Apply split' }).click()
    await expect(dialog.getByRole('status')).toContainText('probe.confirm')
    expect(readFileSync(file, 'utf8')).toBe(
      component(calls.map((call, i) => ([1, 10, 14].includes(i) ? "t('confirm')" : call))),
    )
    await page.reload()
    await page.getByRole('button', { name: 'File history' }).click()
    const history = page.getByRole('dialog', { name: 'File history' })
    await history.getByLabel('Applied change').selectOption({ index: 1 })
    await history
      .getByLabel('Changed file', { exact: true })
      .selectOption({ label: 'src/shared/i18n/pl.json' })
    await expect(history.locator('.file-diff ins')).toContainText('"confirm":"Wyślij"')
    const undo = history.getByRole('button', { name: 'Undo batch' })
    const applied = readFileSync(file, 'utf8')
    writeFileSync(file, applied + ' ')
    await undo.click({ timeout: 3000 })
    await expect(history.getByRole('alert')).toContainText('SplitProbe.tsx')
    expect(readFileSync(file, 'utf8')).toBe(applied + ' ')
    writeFileSync(file, applied)
    await undo.click()
    await expect(history.getByRole('button', { name: 'Redo batch' })).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(component(calls))
    for (const path of paths)
      expect(JSON.parse(readFileSync(path, 'utf8')).probe.confirm).toBeUndefined()
    await history.getByRole('button', { name: 'Redo batch' }).click()
    await expect(undo).toBeVisible()
    expect(readFileSync(file, 'utf8')).toBe(applied)
    paths.forEach((path, i) =>
      expect(JSON.parse(readFileSync(path, 'utf8')).probe).toEqual({
        send: i ? 'Wyślij' : 'Skicka',
        confirm: i ? 'Wyślij' : 'Skicka',
      }),
    )
  } finally {
    if (existsSync(file)) unlinkSync(file)
    paths.forEach((path, i) => writeFileSync(path, original[i]!))
  }
})

test('drills down from project health to source groups, exclusions and missing language entries', async ({
  page,
}) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const metadata = root + '../i18n-studio.metadata.json'
  const originalMetadata = existsSync(metadata) ? readFileSync(metadata, 'utf8') : null
  const source = root + 'HealthProbe.tsx'
  const file = root + 'shared/i18n/sv.json'
  const before = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, JSON.stringify({ ...JSON.parse(before), health: { label: 'Etikett' } }))
    writeFileSync(
      source,
      "import {useTranslations} from 'next-intl';export function HealthProbe(){const t=useTranslations('health');return <><button>Health action</button><button>Health action</button><span>{t('absent')}</span></>}",
    )
    await openCheckout(page)
    const open = page.getByRole('button', { name: 'Project health' })
    await open.click({ timeout: 3000 })
    const dialog = page.getByRole('dialog', { name: 'Project health' })
    const migration = dialog.getByRole('region', { name: 'Migration progress' })
    await expect(migration).toBeVisible({ timeout: 3000 })
    const scope = migration.getByRole('combobox', { name: 'Migration scope' })
    await scope.selectOption('preview')
    await expect(migration).toContainText('visible keys')
    await expect(dialog.getByRole('article').filter({ hasText: 'Free shipping' })).toHaveCount(1)
    await expect(dialog.getByRole('article').filter({ hasText: 'Health action' })).toHaveCount(0)
    await scope.selectOption('all')
    await migration.getByRole('button', { name: 'Continue migration' }).click()
    await expect(dialog.getByRole('heading', { name: 'Ready to translate' })).toBeVisible()
    await dialog.getByRole('searchbox').fill('HealthProbe.tsx')
    await expect(dialog.getByRole('article')).toHaveCount(2)
    const excluded = migration.getByRole('button', { name: /Excluded occurrences/ })
    const previous = Number(await excluded.locator('b').textContent())
    await dialog.getByRole('button', { name: 'Exclude', exact: true }).first().click()
    await expect(excluded.locator('b')).toHaveText(String(previous + 1))
    await excluded.click()
    await dialog.getByRole('searchbox').fill('HealthProbe.tsx')
    await dialog.getByRole('button', { name: 'Restore' }).click()
    await expect(excluded.locator('b')).toHaveText(String(previous))
    await dialog.getByRole('button', { name: /Repeated phrases/ }).click()
    const filter = dialog.getByRole('searchbox')
    await filter.fill('Health action')
    await expect(dialog.getByText('2 occurrences')).toBeVisible()
    await dialog.getByRole('button', { name: 'Review occurrences' }).click()
    await expect(page.getByText('0 of 2 selected', { exact: false })).toBeVisible()
    await page.getByRole('button', { name: 'Close repeated text' }).click()
    await open.click()
    await dialog.getByRole('button', { name: /Hardcoded text/ }).click()
    await filter.fill('HealthProbe.tsx')
    await expect(dialog.getByRole('article')).toHaveCount(2)
    await dialog.getByRole('button', { name: 'Exclude', exact: true }).first().click()
    await dialog.getByRole('button', { name: 'Scan again' }).click()
    await dialog.getByRole('button', { name: /Excluded text/ }).click()
    await filter.fill('HealthProbe.tsx')
    await expect(dialog.getByRole('article')).toHaveCount(1)
    await dialog.getByRole('button', { name: 'Restore' }).click()
    await dialog.getByRole('button', { name: /Hardcoded text/ }).click()
    await filter.fill('HealthProbe.tsx')
    await dialog.getByRole('button', { name: 'Translate', exact: true }).first().click()
    await expect(page.getByLabel('Swedish translation')).toHaveValue('Health action')
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click()
    await open.click()
    await dialog.getByRole('button', { name: /Possibly unused/ }).click()
    await filter.fill('health.')
    await expect(dialog.getByText('health.label', { exact: true })).toBeVisible()
    await expect(dialog.getByText('health.absent', { exact: true })).toHaveCount(0)
    await dialog.getByRole('button', { name: /Polish.*missing/i }).click()
    await filter.fill('health.')
    await expect(dialog.getByText('health.absent', { exact: true })).toBeVisible()
    await dialog.getByRole('button', { name: 'Add health.label' }).click()
    await expect(page.getByLabel('Polish translation')).toBeVisible()
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel', exact: true }).click()
    await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
  } finally {
    if (existsSync(source)) unlinkSync(source)
    if (originalMetadata !== null) writeFileSync(metadata, originalMetadata)
    else if (existsSync(metadata)) unlinkSync(metadata)
    writeFileSync(file, before)
  }
})

test('opens ICU and variable issues in the affected language from project health', async ({
  page,
}) => {
  const root = 'apps/playground-next/.next-e2e/site/src/shared/i18n/'
  const paths = ['sv', 'pl'].map((code) => root + code + '.json')
  const original = paths.map((path) => readFileSync(path, 'utf8'))
  try {
    paths.forEach((path, i) =>
      writeFileSync(
        path,
        JSON.stringify({
          ...JSON.parse(original[i]!),
          health: { broken: i ? '{bad' : 'Hej', greeting: i ? 'Witaj' : 'Hej {name}' },
        }),
      ),
    )
    await openCheckout(page)
    const open = page.getByRole('button', { name: 'Project health' })
    const dialog = page.getByRole('dialog', { name: 'Project health' })
    await open.click()
    await dialog.getByRole('button', { name: /Polish.*ICU errors/ }).click({ timeout: 4000 })
    await expect(dialog.getByText('Invalid ICU syntax')).toBeVisible()
    await dialog.getByRole('button', { name: 'Edit health.broken' }).click()
    const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
    await expect(editor).toHaveValue('{bad')
    await editor.fill('Cześć')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(page.getByText('Saved', { exact: true })).toBeVisible()
    await open.click()
    await expect(dialog.getByRole('button', { name: /Polish.*ICU errors/ })).toContainText('0')
    await dialog.getByRole('button', { name: /Polish.*Variable/ }).click()
    await expect(dialog.getByText('Missing variable: name')).toBeVisible()
    await expect(dialog.getByText('Compared with Swedish')).toBeVisible()
    await dialog.getByRole('button', { name: 'Edit health.greeting' }).click()
    await expect(editor).toHaveValue('Witaj')
    await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
  } finally {
    paths.forEach((path, i) => writeFileSync(path, original[i]!))
  }
})

test('renders opted-in arguments on the server for one embedded request only', async ({
  page,
  request,
}) => {
  const frame = await openCheckout(page)
  const inspector = page.getByRole('region', { name: 'Translation inspector' })
  await page.getByRole('button', { name: 'views.checkout.price' }).click()
  await inspector.getByLabel('Sample for amount').fill('13.5')
  await inspector.getByLabel('Sample for currency').fill('EUR')
  const server = inspector.getByRole('button', { name: 'Render on server' })
  await expect(server).toBeVisible()
  await server.click()
  await expect(frame.getByText('13,5 EUR', { exact: true })).toBeVisible()
  const url = 'http://localhost:3011/checkout'
  const sample = (count: number) =>
    url +
    '?__i18nSample=' +
    encodeURIComponent(
      JSON.stringify({ locale: 'sv', key: 'views.checkout.itemCount', values: { count } }),
    )
  const bodies = await Promise.all(
    [sample(0), sample(22), url].map(async (path) => (await request.get(path)).text()),
  )
  expect(bodies[0]).toContain('Inga varor</span>')
  expect(bodies[1]).toContain('22 varor</span>')
  expect(bodies[2]).toContain('1 vara</span>')
  await inspector.getByRole('button', { name: 'Reset server preview' }).click()
  await expect(frame.getByText('99 SEK', { exact: true })).toBeVisible()
})

test('inserts dates, times and currency and previews local time across DST', async ({ page }) => {
  await openCheckout(page)
  await page.getByRole('button', { name: 'Add key' }).click()
  const dialog = page.getByRole('dialog')
  await dialog.getByRole('button', { name: 'Variables', exact: true }).click()
  for (const [name, type, sample] of [
    ['day', 'date', '2026-03-28T23:30'],
    ['clock', 'time', '2026-03-29T01:30'],
    ['total', 'currency', '12.5'],
  ] as const) {
    await dialog.getByLabel('Variable name').fill(name)
    await dialog.getByLabel('Variable type').selectOption(type, { timeout: 2000 })
    if (type === 'currency') await dialog.getByLabel('Currency code').selectOption('USD')
    await dialog.getByRole('button', { name: 'Add variable' }).click()
    await dialog.getByLabel('Sample for ' + name).fill(sample)
    await dialog.getByRole('button', { name: 'Insert ' + name + ' in Swedish' }).click()
  }
  await dialog.getByLabel('Preview time zone for Swedish').selectOption('Europe/Warsaw')
  await expect(dialog.getByLabel('Swedish translation')).toHaveValue(
    '{day, date}{clock, time, short}{total, number, ::currency/USD}',
  )
  await expect(dialog.locator('.variable-preview [lang=sv]')).toContainText('2026-03-2903:3012,50')
})

for (const colorScheme of ['light', 'dark'] as const) {
  test(`supports keyboard navigation and accessible Studio controls in ${colorScheme} mode @a11y`, async ({
    page,
  }) => {
    await page.emulateMedia({ colorScheme })
    await openCheckout(page)
    const price = page.getByRole('button', { name: 'views.checkout.price' })
    await expect(price).toBeVisible()
    await checkAccessibility(page, 'Live Studio')
    await price.press('Enter')
    await expect(page.getByLabel('Sample for amount')).toBeVisible()
    await checkAccessibility(page, 'Variable inspector')
    const add = page.getByRole('button', { name: 'Add key' })
    await add.press('Enter')
    const key = page.getByRole('combobox', { name: 'Key', exact: true })
    await expect(key).toBeFocused()
    await checkAccessibility(page, 'Add key')
    await key.press('Tab')
    await expect(page.getByRole('dialog').locator(':focus')).toHaveCount(1)
    await page.keyboard.press('Shift+Tab')
    await expect(key).toBeFocused()
    await key.press('ArrowDown')
    await expect(
      page.getByRole('listbox', { name: 'Suggestions' }).getByRole('option', { selected: true }),
    ).toHaveCount(1)
    await key.press('Escape')
    await expect(key).toBeFocused()
    await key.press('Escape')
    await expect(page.getByRole('dialog')).toHaveCount(0)
    await expect.soft(add).toBeFocused({ timeout: 1000 })
    const health = page.getByRole('button', { name: 'Project health' })
    await health.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Project health' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Scan again' })).toBeVisible()
    await checkAccessibility(page, 'Project health')
    await page.keyboard.press('Escape')
    await expect.soft(health).toBeFocused({ timeout: 1000 })
    const formats = page.getByRole('button', { name: 'Formats' })
    await formats.press('Enter')
    await expect(page.getByRole('dialog', { name: 'Format playground' })).toBeVisible()
    await checkAccessibility(page, 'Format playground')
    await page.keyboard.press('Escape')
    await expect.soft(formats).toBeFocused({ timeout: 1000 })
    await page.setViewportSize({ width: 375, height: 740 })
    await checkAccessibility(page, 'Narrow Studio')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
  })
}

test('returns focus to sidebar controls after keyboard dismissal @a11y', async ({ page }) => {
  await openCheckout(page)
  for (const [name, title] of [
    ['Key usage', 'Key usage'],
    ['Find repeated text', 'Repeated project text'],
    ['File history', 'File history'],
  ] as const) {
    const toggle = page.getByRole('button', { name, exact: true })
    await toggle.press('Enter')
    const dialog = page.getByRole('dialog', { name: title })
    await expect(dialog).toBeVisible()
    await expect(dialog.getByRole('button').first()).toBeEnabled()
    if (name === 'Key usage')
      await expect(dialog.getByRole('button', { name: 'Scan again' })).toBeVisible()
    if (name === 'Find repeated text') await expect(dialog.locator('.repeat-copy')).toBeVisible()
    await checkAccessibility(page, title)
    await page.keyboard.press('Escape')
    await expect(dialog).toBeHidden()
    await expect.soft(toggle).toBeFocused({ timeout: 1000 })
  }
})

test('inspects unmarked text nodes without wrapping content or assuming a source file', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const host = frame.locator('#custom-content')
  await frame.locator('body').evaluate((body) => {
    const box = document.createElement('div')
    box.id = 'custom-content'
    box.style.cssText = 'position:fixed;top:80px;left:40px;z-index:2147483647;background:white'
    box.innerHTML =
      '<h1>Unmarked heading</h1>Loose words <b>Middle label</b> Plain ending<p hidden>Hidden words</p><p translate="no">Brand words</p><p contenteditable>Draft words</p><textarea>Private words</textarea><code>Code words</code><span data-i18n-key="ignored">Translated words</span>'
    body.append(box)
  })
  const rendered = page.getByRole('region', { name: 'Rendered text' })
  await expect(rendered).toHaveCount(0)
  const toggle = page.getByRole('button', { name: 'Inspect translations' })
  await toggle.click()
  await expect(rendered.getByText('Unmarked heading', { exact: true })).toBeVisible()
  await expect(rendered.getByText('Loose words', { exact: true })).toBeVisible()
  await expect(rendered.getByText('Plain ending', { exact: true })).toBeVisible()
  await expect(rendered).not.toContainText(
    /Hidden words|Brand words|Draft words|Private words|Code words|Translated words|Free shipping/,
  )
  expect(await host.evaluate((el) => el.childNodes[1]?.nodeType)).toBe(3)
  await expect
    .poll(() =>
      host.evaluate((el) =>
        Array.from(CSS.highlights.get('studio-rendered') ?? []).some(
          (range) => range.startContainer === el.childNodes[1],
        ),
      ),
    )
    .toBe(true)
  const point = await host.evaluate((el) => {
    const range = document.createRange()
    range.selectNodeContents(el.childNodes[3]!)
    const rect = range.getBoundingClientRect()
    return {
      x: rect.left + rect.width / 2 - el.getBoundingClientRect().left,
      y: rect.top + rect.height / 2 - el.getBoundingClientRect().top,
    }
  })
  await host.click({ position: point })
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Plain ending')
  await expect(dialog.getByLabel('Replace text in component')).toHaveCount(0)
  await expect(dialog).toContainText('No verified source location')
  await dialog.getByLabel('Key').fill('ui.unmarked')
  await dialog.getByLabel('Polish translation').fill('Zakończenie')
  await dialog.getByRole('button', { name: 'Shared packages' }).click()
  const packages = page.getByRole('dialog', { name: 'Shared packages' })
  await packages.getByRole('button', { name: 'Close settings' }).click()
  await expect(dialog.getByLabel('Polish translation')).toHaveValue('Zakończenie')
  await expect(dialog.getByLabel('Key')).toHaveValue('ui.unmarked')
  await expect(dialog.getByRole('button', { name: 'Find in project' })).toBeVisible()
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await host.evaluate((el) => {
    el.childNodes[3]!.textContent = 'Updated ending'
  })
  await expect(rendered.getByText('Updated ending')).toBeVisible()
  await expect(rendered.getByText('Plain ending')).toHaveCount(0)
  await toggle.click()
  await expect(rendered).toHaveCount(0)
  expect(await host.evaluate(() => CSS.highlights.has('studio-rendered'))).toBe(false)
})

test('binds a count from JSX and previews a plural before updating the source and catalogs', async ({
  page,
}) => {
  const root = 'apps/playground-next/.next-e2e/site/src/'
  const file = root + 'features/checkout/index.tsx'
  const paths = [file, root + 'shared/i18n/sv.json', root + 'shared/i18n/pl.json']
  const before = paths.map((path) => readFileSync(path, 'utf8'))
  const source = before[0]!
    .replace(
      '  const t = createTranslator',
      '  const statistics = { jobs: { total: 25000 } }\n  const t = createTranslator',
    )
    .replace('Free shipping', '{statistics.jobs.total} jobs')
  try {
    const frame = await openCheckout(page)
    await expect(page.getByRole('region', { name: 'Hardcoded text' })).toContainText(
      'Free shipping',
    )
    writeFileSync(file, source)
    await expect(page.getByRole('region', { name: 'Hardcoded text' })).toContainText('25000 jobs')
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    const label = frame.getByText('25000 jobs', { exact: true })
    await expect(label).toHaveCSS('outline-style', 'dashed')
    await label.click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await expect(dialog.getByRole('button', { name: 'Plural forms' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await expect(dialog.getByLabel('Source expression for count')).toHaveValue(
      'statistics.jobs.total',
    )
    await expect(dialog.getByLabel('Replace text in component')).toBeChecked()
    const sv = dialog.getByRole('group', { name: 'Swedish' })
    await expect(sv.getByLabel('Preview count')).toHaveValue('25000')
    await expect(sv.getByRole('textbox', { name: 'other form' })).toHaveValue('# jobs')
    await sv.getByRole('textbox', { name: 'other form' }).fill('# jobb')
    const pl = dialog.getByRole('group', { name: 'Polish' })
    await pl.getByRole('textbox', { name: 'other form' }).fill('# ofert pracy')
    await dialog.getByLabel('Key').fill('views.checkout.jobCount')
    await dialog.getByRole('button', { name: 'Create & replace' }).click()
    await expect(dialog).toContainText(
      "t('views.checkout.jobCount', { count: statistics.jobs.total })",
    )
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await expect(dialog).toBeHidden()
    await expect(frame.locator('[data-i18n-key="views.checkout.jobCount"]')).toHaveText(
      /25\s?000 jobb/,
    )
    expect(readFileSync(file, 'utf8')).toContain(
      "t('views.checkout.jobCount', { count: statistics.jobs.total })",
    )
    expect(JSON.parse(readFileSync(paths[2]!, 'utf8')).views.checkout.jobCount).toBe(
      '{count, plural, other {# ofert pracy}}',
    )
  } finally {
    paths.forEach((path, index) => writeFileSync(path, before[index]!))
  }
})

test('opens the creator for a selected rendered source and lets a literal count use a local variable', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/features/checkout/index.tsx'
  const original = readFileSync(file, 'utf8')
  const source =
    original
      .replace(
        '  const t = createTranslator',
        '  const availableJobs = 17\n  const t = createTranslator',
      )
      .replace('<small>Free shipping</small>', '<CampaignHeadline>25 000 jobs</CampaignHeadline>') +
    '\nfunction CampaignHeadline({children}:{children:string}){return <small>{children}</small>}'
  try {
    const frame = await openCheckout(page)
    await expect(frame.getByText('Free shipping', { exact: true })).toBeVisible()
    writeFileSync(file, source)
    await expect(frame.getByText('25 000 jobs', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await page.getByRole('region', { name: 'Rendered text' }).getByText('25 000 jobs').click()
    await page.getByLabel('Key', { exact: true }).fill('views.checkout.jobCount')
    await page.getByLabel('Polish translation').fill('Moja wersja')
    await page.getByRole('button', { name: 'Find in project' }).click()
    await page.getByRole('button', { name: /Use source.*checkout\/index.tsx/ }).click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    const count = dialog.getByLabel('Source expression for count')
    await expect(count).toHaveValue('25000')
    await count.selectOption('availableJobs')
    await expect(dialog.getByLabel('Key')).toHaveValue('views.checkout.jobCount')
    await expect(dialog).toContainText('Dynamic count')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText("t('views.checkout.jobCount', { count: availableJobs })")
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
    await expect(page.getByLabel('Polish translation')).toHaveValue('Moja wersja')
    await expect(frame.getByText('25 000 jobs')).toBeVisible()
  } finally {
    writeFileSync(file, original)
  }
})

test('keeps sample values out of the generated variable call', async ({ page }) => {
  const file = 'apps/playground-next/.next-e2e/site/src/features/checkout/index.tsx'
  const original = readFileSync(file, 'utf8')
  const source = original
    .replace(
      '  const t = createTranslator',
      "  const user = { name: 'Alex' }\n  const t = createTranslator",
    )
    .replace('Free shipping', 'Hello {user.name}')
  try {
    writeFileSync(file, source)
    const frame = await openCheckout(page)
    await expect(page.getByRole('region', { name: 'Hardcoded text' })).toContainText('Hello Alex')
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    const label = frame.getByText('Hello Alex', { exact: true })
    await expect(label).toHaveCSS('outline-style', 'dashed')
    await label.click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await expect(dialog.getByLabel('Source expression for name')).toHaveValue('user.name')
    await expect(dialog.getByLabel('Swedish translation')).toHaveValue('Hello {name}')
    await dialog.getByLabel('Key').fill('views.checkout.welcome')
    await dialog.getByLabel('Sample for name').fill('Chris')
    await dialog.getByLabel('Polish translation').fill('Cześć {name}')
    await expect(dialog.getByText('Cześć Chris')).toBeVisible()
    await dialog.getByRole('button', { name: 'Create & replace' }).click()
    await expect(dialog).toContainText("t('views.checkout.welcome', { name: user.name })")
    await expect(dialog).not.toContainText('Chris')
    expect(readFileSync(file, 'utf8')).toBe(source)
    await dialog.getByRole('button', { name: 'Cancel' }).click()
  } finally {
    writeFileSync(file, original)
  }
})

test('traces an unmarked formatted label and reviews the scope without changing the app', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/features/checkout/index.tsx'
  const original = readFileSync(file, 'utf8')
  const source =
    original
      .replace(
        '  const t = createTranslator({ locale, messages })',
        [
          '  const t = createTranslator({ locale, messages })',
          '  const jobFilters = 25000',
          '  const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`',
        ].join('\n'),
      )
      .replace(
        '<small>Free shipping</small>',
        '<CampaignHeadline>{jobCountLabel}</CampaignHeadline><span hidden>{jobCountLabel}</span>',
      ) +
    '\nfunction CampaignHeadline({children}:{children:string}){return <small>{children}</small>}\nfunction getHeroJobCount(value:number){return value}\nfunction formatJobCount(value:number){return value.toLocaleString("sv-SE").replace(/\\s/g," ")}'
  try {
    const frame = await openCheckout(page)
    await expect(frame.getByText('Free shipping', { exact: true })).toBeVisible()
    writeFileSync(file, source)
    await expect(frame.locator('small').filter({ hasText: '25 000 jobs' })).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await page
      .getByRole('region', { name: 'Rendered text' })
      .getByText('25 000 jobs')
      .first()
      .click()
    await page.getByRole('button', { name: 'Find in project' }).click()
    await page
      .getByRole('button', { name: /Use source.*checkout\/index.tsx/ })
      .first()
      .click()
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await expect(dialog.getByLabel('Change scope')).toHaveValue('usage')
    await expect(dialog.getByLabel('Number formatting')).toHaveValue('keep')
    await expect(dialog).toContainText('2 references')
    await dialog.getByLabel('Key').fill('views.checkout.jobCount')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText('formattedCount: formattedCount')
    await expect(dialog).toContainText('{formattedCount} jobs')
    await dialog.getByRole('button', { name: 'Back', exact: true }).click()
    await dialog.getByLabel('Change scope').selectOption('definition')
    await dialog.getByLabel('Number formatting').selectOption('locale')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText(
      "const jobCountLabel = t('views.checkout.jobCount', { count: jobCount })",
    )
    expect(readFileSync(file, 'utf8')).toBe(source)
  } finally {
    writeFileSync(file, original)
  }
})

test('reviews an inactive conditional label from the rendered branch', async ({ page }) => {
  const file = 'apps/playground-next/.next-e2e/site/src/features/checkout/index.tsx'
  const original = readFileSync(file, 'utf8')
  const source = original.replace(
    '<small>Free shipping</small>',
    "<small>{true ? 'Send order' : 'Sending order'}</small>",
  )
  try {
    const frame = await openCheckout(page)
    await expect(frame.getByText('Free shipping', { exact: true })).toBeVisible()
    writeFileSync(file, source)
    await expect(frame.getByText('Send order', { exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    await page
      .getByRole('region', { name: 'Rendered text' })
      .getByText('Send order', { exact: true })
      .first()
      .click()
    await page.getByRole('button', { name: 'Find in project' }).click()
    await page.getByRole('button', { name: /Other branch.*Sending order/ }).click({ timeout: 5000 })
    const dialog = page.getByRole('dialog', { name: 'Add key' })
    await expect(dialog).toContainText('JSX · false')
    await dialog.getByLabel('Key').fill('views.checkout.sending')
    await dialog.getByRole('button', { name: 'Preview changes' }).click()
    await expect(dialog).toContainText("true ? 'Send order' : t('views.checkout.sending')")
    await expect(dialog).toContainText('Sending order')
    expect(readFileSync(file, 'utf8')).toBe(source)
  } finally {
    writeFileSync(file, original)
  }
})

test('guides manual language integration in a custom project without offering writes', async ({
  page,
}) => {
  await openCheckout(page)
  await page.getByRole('button', { name: 'Settings', exact: true }).click()
  const dialog = page.getByRole('dialog', { name: 'Settings' })
  await dialog.getByRole('button', { name: 'Languages' }).click()
  await dialog.getByRole('button', { name: 'Plan language' }).click()
  await dialog.getByRole('searchbox').fill('de-AT')
  await dialog.getByRole('button', { name: /de-AT/ }).click()
  await dialog.getByRole('button', { name: 'Review changes' }).click()
  await expect(dialog.getByRole('heading', { name: 'Manual integration' })).toBeVisible()
  await expect(dialog).toContainText('src/shared/i18n/de-AT.json')
  await expect(dialog).toContainText('i18n-studio.config.ts')
  await expect(dialog.getByRole('button', { name: 'Apply changes' })).toHaveCount(0)
})

test('filters the translation table, reviews a batch and opens a cell by keyboard @a11y', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/i18n-studio.metadata.json'
  const before = existsSync(file) ? readFileSync(file) : null
  try {
    await openCheckout(page)
    const open = page.getByRole('button', { name: 'Translation table', exact: true })
    await open.click({ timeout: 4000 })
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await table.getByLabel('Namespace').selectOption('ui')
    await table.getByLabel('Review language').selectOption('sv')
    await expect(table.getByRole('row')).toHaveCount(3)
    await checkAccessibility(page, 'Translation table')
    await table.getByLabel('Select page').check()
    await table.getByLabel('Set status').selectOption('Approved')
    await table.getByRole('button', { name: 'Review 2 changes' }).click()
    await table.getByRole('button', { name: 'Apply changes' }).click()
    await expect(table.getByRole('status')).toContainText('Updated 2')
    await table.getByLabel('Filter status').selectOption('Approved')
    await table.getByRole('searchbox').fill('zapłać')
    await expect(table.getByRole('row')).toHaveCount(3)
    await table.getByRole('button', { name: 'Key usage for ui.checkout.pay' }).click()
    const usage = page.getByRole('dialog', { name: 'Key usage' })
    await expect(usage.getByRole('searchbox')).toHaveValue('ui.checkout.pay')
    await page.keyboard.press('Escape')
    await expect(table).toBeVisible()
    const cell = table.getByRole('button', { name: 'Edit ui.checkout.pay in sv' })
    await cell.focus()
    await page.keyboard.press('ArrowDown')
    await expect(table.getByRole('button', { name: 'Edit ui.common.pay in sv' })).toBeFocused()
    await page.keyboard.press('Enter')
    await expect(page.getByRole('region', { name: 'Translation inspector' })).toContainText(
      'ui.common.pay',
    )
  } finally {
    if (before) writeFileSync(file, before)
    else if (existsSync(file)) unlinkSync(file)
  }
})

test('opens a missing translation from the translation table without changing preview language', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/sv.json'
  const original = readFileSync(file, 'utf8')
  try {
    writeFileSync(file, JSON.stringify({ ...JSON.parse(original), tableExample: 'Exempel' }))
    await openCheckout(page)
    await page.getByRole('button', { name: 'Translation table', exact: true }).click()
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Missing')
    await table.getByRole('searchbox').fill('tableExample')
    await expect(table.getByLabel('Select page')).toBeDisabled()
    await table.getByRole('button', { name: 'Edit tableExample in pl' }).click()
    await expect(page.getByRole('dialog').getByLabel('Key', { exact: true })).toHaveValue(
      'tableExample',
    )
    await page.keyboard.press('Escape')
    await expect(page.getByRole('combobox', { name: 'Preview language' })).toHaveValue('profile')
  } finally {
    writeFileSync(file, original)
  }
})

test('compares changed source text and accepts the current wording for one language @a11y', async ({
  page,
}) => {
  const root = 'apps/playground-next/.next-e2e/site/'
  const source = root + 'src/shared/i18n/sv.json'
  const file = root + 'i18n-studio.metadata.json'
  const original = readFileSync(source, 'utf8')
  const before = existsSync(file) ? readFileSync(file) : null
  try {
    await openCheckout(page)
    const open = page.getByRole('button', { name: 'Translation table', exact: true })
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await open.click()
    await table.getByRole('button', { name: 'Track source changes' }).click({ timeout: 3000 })
    await table.getByRole('button', { name: 'Save baseline' }).click()
    await expect(table.getByRole('status')).toContainText('Source baseline saved')
    await page.keyboard.press('Escape')
    const messages = JSON.parse(original)
    messages.ui.checkout.pay = 'Betala nu'
    writeFileSync(source, JSON.stringify(messages))
    await open.click()
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Source changed')
    await expect(table.getByRole('row')).toHaveCount(2)
    await table.getByText('Source changed · sv', { exact: true }).click()
    await expect(table.locator('ins')).toContainText('nu')
    await checkAccessibility(page, 'Source comparison')
    await table.getByRole('button', { name: 'Edit ui.checkout.pay in pl' }).click()
    await page.getByRole('button', { name: 'Context & glossary' }).click()
    const editor = page.getByRole('dialog', { name: 'Context & glossary' })
    await expect(editor.getByLabel('Review status')).toHaveValue('Needs review')
    await expect(editor.locator('ins')).toContainText('nu')
    await page.keyboard.press('Escape')
    await open.click()
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByLabel('Filter status').selectOption('Source changed')
    await table.getByLabel('Select page').check()
    await table.getByLabel('Set status').selectOption('Approved')
    await table.getByRole('button', { name: 'Review 1 change' }).click()
    await expect(table.locator('ins')).toContainText('nu')
    await table.getByRole('button', { name: 'Apply changes' }).click()
    await expect(table.getByText('No matching translations.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(
      page
        .getByRole('region', { name: 'Translation inspector' })
        .getByText('Approved', { exact: true }),
    ).toBeVisible()
  } finally {
    writeFileSync(source, original)
    if (before) writeFileSync(file, before)
    else if (existsSync(file)) unlinkSync(file)
  }
})

test('transfers translations through scoped files and applies only selected changes @a11y', async ({
  page,
}) => {
  const file = 'apps/playground-next/.next-e2e/site/src/shared/i18n/pl.json'
  const original = readFileSync(file, 'utf8')
  try {
    await openCheckout(page)
    await page.getByRole('button', { name: 'Translation table', exact: true }).click()
    const table = page.getByRole('dialog', { name: 'Translation table' })
    await table.getByLabel('Namespace').selectOption('ui')
    await table.getByLabel('Review language').selectOption('pl')
    await table.getByRole('button', { name: 'Import & export' }).click({ timeout: 3000 })
    const transfer = page.getByRole('dialog', { name: 'Import & export' })
    const upload = transfer.getByLabel('Translation file')
    await checkAccessibility(page, 'Catalog transfer')
    for (const format of ['json', 'csv', 'xlsx']) {
      await transfer.getByLabel('Export format').selectOption(format)
      const download = page.waitForEvent('download')
      await transfer.getByRole('button', { name: 'Download' }).click()
      const result = await download
      const buffer = readFileSync(await result.path())
      if (format === 'json')
        expect(JSON.parse(buffer.toString())).toEqual({ ui: JSON.parse(original).ui })
      await upload.setInputFiles({
        name: result.suggestedFilename(),
        mimeType: 'application/octet-stream',
        buffer,
      })
      await transfer.getByRole('button', { name: 'Review import' }).click()
      await expect(transfer).toContainText('No changes · 2 skipped')
      await transfer.getByRole('button', { name: 'Back' }).click()
    }
    await upload.setInputFiles({
      name: 'pl.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ ui: { checkout: { pay: 'Kup teraz' }, new: 'Nowy' }, outside: 'Inny' }),
      ),
    })
    await expect(transfer.getByLabel('Missing only')).toBeChecked()
    await transfer.getByLabel('Missing only').uncheck()
    await transfer.getByRole('button', { name: 'Review import' }).click()
    await expect(transfer).toContainText('Kup teraz')
    await expect(transfer.getByLabel('Import ui.checkout.pay')).not.toBeChecked()
    await checkAccessibility(page, 'Review import')
    await transfer.getByRole('button', { name: 'Apply 1 change', exact: true }).click()
    await expect(table.getByRole('status')).toContainText('Imported 1')
    const saved = JSON.parse(readFileSync(file, 'utf8'))
    expect(saved.ui.new).toBe('Nowy')
    expect(saved.ui.checkout.pay).toBe('Zapłać')
    expect(saved.outside).toBeUndefined()
    await page.keyboard.press('Escape')
    await page.getByRole('button', { name: 'File history' }).click()
    const history = page.getByRole('dialog', { name: 'File history' })
    await history.getByLabel('Applied change').selectOption({ index: 1 })
    await history.getByRole('button', { name: 'Undo batch' }).click()
    await expect.poll(() => readFileSync(file, 'utf8')).toBe(original)
  } finally {
    writeFileSync(file, original)
  }
})

test('offers recovery for missing markers and incompatible namespaces without discarding translations', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const shipping = frame.getByText('Free shipping', { exact: true })
  await expect(page.getByRole('button', { name: 'Inspect translations' })).toBeEnabled()
  const marker = await shipping.getAttribute('data-i18n-static')
  await shipping.evaluate((node) => node.setAttribute('data-i18n-static', ''))
  await page.getByRole('button', { name: 'Inspect translations' }).click()
  await shipping.click()
  const dialog = page.getByRole('dialog', { name: 'Add key' })
  await expect(dialog.getByRole('button', { name: 'Shared packages' })).toBeVisible({
    timeout: 2000,
  })
  await expect(dialog.getByRole('button', { name: 'View source' })).toHaveCount(0)
  await dialog.getByRole('button', { name: 'Cancel' }).click()
  await shipping.evaluate(
    (node, value) => node.setAttribute('data-i18n-static', value),
    JSON.stringify({ ...JSON.parse(marker!), namespaces: ['views.checkout'] }),
  )
  await shipping.click()
  await dialog.getByLabel('Polish translation').fill('Darmowa dostawa')
  await dialog.getByLabel('Key', { exact: true }).fill('nav.shipping')
  await dialog.getByRole('button', { name: 'Use views.checkout.shipping', exact: true }).click()
  await expect(dialog.getByLabel('Key', { exact: true })).toHaveValue('views.checkout.shipping')
  await expect(dialog.getByLabel('Polish translation')).toHaveValue('Darmowa dostawa')
})

test('inspects optimized images, video and audio and reviews a real client source change', async ({
  page,
}) => {
  const frame = await openCheckout(page)
  const cwd = 'apps/playground-next/.next-e2e/site'
  await page.getByRole('button', { name: 'Media Library', exact: true }).click()
  const library = page.getByRole('dialog', { name: 'Media Library' })
  await expect(library.getByRole('button', { name: 'Add media' })).toBeEnabled()
  await library.getByRole('button', { name: 'Close media library' }).click()
  const manifest = cwd + '/src/shared/i18n/media/manifest.json'
  const previous = readFileSync(manifest, 'utf8')
  const path = 'apps/playground-next/.next-e2e/site/src/MigrationCard.tsx'
  const source = 'https://example.org/banner.png'
  const original = `'use client'
 export function Card(){ return <img alt="Banner" src="${source}"/> }`
  writeFileSync(path, original)
  try {
    await page.getByRole('button', { name: 'Inspect translations' }).click()
    for (const [tag, url] of [
      ['video', '/movie.mp4'],
      ['audio', '/intro.mp3'],
      ['img', '/_next/image?url=' + encodeURIComponent(source) + '&w=128&q=75'],
    ] as const) {
      await frame.locator('body').evaluate(
        (body, [tag, url]) => {
          const node = document.createElement(tag!)
          node.setAttribute('src', url!)
          node.setAttribute('id', 'inspect-media')
          if (node instanceof HTMLMediaElement) node.controls = true
          node.style.cssText =
            'position:fixed;top:10px;left:10px;width:120px;height:80px;z-index:99999'
          body.prepend(node)
        },
        [tag, url],
      )
      await frame.locator('#inspect-media').click()
      await page
        .getByRole('region', { name: 'Media inspector' })
        .getByRole('button', { name: 'Link media' })
        .click()
      const dialog = page.getByRole('dialog', { name: 'Link media' })
      await expect(dialog, tag).toBeVisible()
      if (tag !== 'img') {
        await expect(dialog.getByText(url, { exact: true })).toBeVisible()
        await expect(dialog.getByText(/pass the resolved URL/i)).toBeVisible()
        await page.keyboard.press('Escape')
        await frame.locator('#inspect-media').evaluate((node) => node.remove())
        continue
      }
      await dialog.getByLabel(/MigrationCard.tsx/).check()
      await dialog.getByLabel('Media key').fill('store.banner')
      await checkAccessibility(page, 'Link media')
      await dialog.getByRole('button', { name: 'Preview changes' }).click()
      await expect(dialog.getByRole('button', { name: 'Apply changes' })).toBeVisible()
      expect(readFileSync(path, 'utf8')).toBe(original)
      await dialog.getByRole('button', { name: 'Apply changes' }).click()
      await expect.poll(() => readFileSync(path, 'utf8')).toContain('useLocalizedMedia()')
    }
  } finally {
    unlinkSync(path)
    writeFileSync(manifest, previous)
  }
})
