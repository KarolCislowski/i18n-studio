import axe from 'axe-core'
import { prepareComplexShop } from './complex-shop.mjs'
import assert from 'node:assert/strict'
import { execFileSync, spawn } from 'node:child_process'
import {
  mkdirSync,
  symlinkSync,
  readFileSync,
  existsSync,
  cpSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { once } from 'node:events'
import { createServer } from 'node:net'
import { resolve } from 'node:path'
import { chromium, expect } from '@playwright/test'

const shared = process.argv.includes('--workspace')
const complex = shared || process.argv.includes('--complex')
const shop = resolve('tests/cli/shop')
const read = (path) => readFileSync(resolve(shop, path), 'utf8')
assert.ok(existsSync(resolve(shop, 'package.json')), 'Expected a standalone Yarn shop')
assert.doesNotMatch(read('package.json'), /next-intl|dev-i18n-studio/)
for (const route of ['features/catalog.tsx', 'features/product.tsx']) {
  assert.match(read(route), /<button>Add to cart<\/button>/)
}
assert.match(read('features/cart.tsx'), /<label htmlFor="gift">Add to cart<\/label>/)

async function freePort() {
  const server = createServer().listen(0, 'localhost')
  await once(server, 'listening')
  const { port } = server.address()
  server.close()
  return String(port)
}

async function migrate(cwd, env) {
  const browser = await chromium.launch()
  const page = await browser.newPage()
  const missing = new Set()
  page.on('console', (message) => {
    for (const match of message.text().matchAll(/MISSING_MESSAGE[^\n]*?(nav\.(?:home|sales))/g))
      missing.add(match[1])
  })
  page.on('pageerror', (error) => {
    if (error.message.includes('MISSING_MESSAGE')) missing.add(error.message)
  })
  page.setDefaultTimeout(10000)
  const child = spawn(
    process.execPath,
    ['node_modules/dev-i18n-studio/bin/dev-i18n-studio.mjs', 'init', '--no-open'],
    { cwd, env: { ...env, HOME: cwd, USERPROFILE: cwd }, stdio: ['ignore', 'pipe', 'inherit'] },
  )
  const exit = once(child, 'exit')
  try {
    const [output] = await Promise.race([once(child.stdout, 'data'), exit])
    const url = String(output).trim().split(' ').at(-1)
    child.stdout.resume()
    await page.goto(url)
    const click = (name) => page.getByRole('button', { name, exact: true }).click()
    if (shared) {
      await click('Shared packages')
      await page.getByRole('checkbox', { name: /@shop\/ui/ }).check()
      await click('Save packages')
      await expect(page.getByText(/Shared packages saved/)).toBeVisible()
      await click('Close settings')
    }
    await click('Continue')
    await page.getByLabel('Source language').fill('en')
    await page.getByLabel('Additional languages').fill('pl')
    await click('Review plan')
    if (shared) {
      await page.getByRole('checkbox', { name: /Codex/ }).check()
      await expect(
        page.getByText('.agents/skills/i18n-studio-languages/SKILL.md', { exact: true }),
      ).toBeVisible()
    }
    await page.getByLabel('Set up live preview').check()
    await page.getByLabel('Next.js port').fill(await freePort())
    const studio = await freePort()
    await page.getByLabel('Studio port').fill(studio)
    for (const name of [
      'Apply changes',
      'Keep changes',
      'Forget undo history',
      'Scan project text',
    ])
      await click(name)
    await page.getByText('Review repeated text', { exact: true }).click()
    await page.getByRole('button', { name: /Add to cart.*3 occurrences/ }).click()
    await click('Select Button (2)')
    await page.getByLabel('Shared key').fill('actions.add')
    await page.getByLabel('Translation (pl)').fill('Dodaj do koszyka')
    await click('Review 2 occurrences')
    await click('Apply 2 replacements')
    await expect(page.getByText('Linked 2 occurrences to actions.add.')).toBeVisible()
    for (const file of ['catalog', 'product'])
      assert.match(
        readFileSync(resolve(cwd, 'features', file + '.tsx'), 'utf8'),
        /t\('actions.add'\)/,
      )
    assert.equal(readFileSync(resolve(cwd, 'features/cart.tsx'), 'utf8'), read('features/cart.tsx'))
    await page.reload()
    await click('Scan project text')
    await expect(page.getByText(/Reused analysis for [1-9]/)).toBeVisible()
    await click('Launch Studio')
    await page.waitForURL('http://localhost:' + studio + '/', { timeout: 60000 })
    const frame = page.frameLocator('iframe[title="Application preview"]')
    const add = frame.getByRole('button', { name: 'Add to cart' })
    await expect(add).toHaveAttribute('data-i18n-key', 'actions.add', { timeout: 30000 })
    if (complex) {
      await expect(
        page
          .getByRole('region', { name: 'Hardcoded text' })
          .getByRole('button', { name: /Lighting/ }),
      ).toBeVisible()
      await expect(frame.locator('[data-studio-copy]')).toHaveCount(0)
    }
    if (shared) {
      await click('Settings')
      await expect(page.getByRole('checkbox', { name: /@shop\/ui/ })).toBeChecked()
      await page.getByRole('checkbox', { name: /@shop\/icons/ }).check()
      await click('Save packages')
      await expect(page.getByText(/Shared packages saved/)).toBeVisible()
      await click('Close settings')
      assert.deepEqual(
        JSON.parse(
          readFileSync(resolve(cwd, 'i18n-studio.workspaces.json'), 'utf8'),
        ).packages.sort(),
        ['packages/icons', 'packages/ui'],
      )
    }
    await click('Inspect translations')
    if (shared) {
      const nav = frame.getByText('Store home', { exact: true })
      await expect(nav).toHaveCSS('outline-style', 'dashed')
      await nav.click()
      const creator = page.getByRole('dialog', { name: 'Add key' })
      await expect(creator).toContainText('@workspace/packages/ui/Nav.tsx')
      await creator.getByLabel('Key').fill('nav.home')
      await creator.getByLabel('pl translation').fill('Strona sklepu')
      await click('Preview changes')
      await expect(creator).toContainText('const translate = useCopy()')
      await click('Apply changes')
      await expect(frame.locator('[data-i18n-key="nav.home"]')).toHaveText('Store home', {
        timeout: 15000,
      })
      await click('Inspect translations')
      await page
        .getByRole('region', { name: 'Rendered text' })
        .getByText('Shop sales', { exact: true })
        .click()
      await click('Find in project')
      await page.getByRole('button', { name: /Use source.*links\[0\]\.label/ }).click()
      await expect(creator).toContainText('links[0].label')
      await creator.getByRole('button', { name: 'ui.nav.shopSales' }).click()
      await expect(creator.getByLabel('Key')).toHaveValue('ui.nav.shopSales')
      await creator.getByLabel('Key').fill('nav.sales')
      await creator.getByLabel('pl translation').fill('Wyprzedaż')
      await click('Preview changes')
      await expect(creator).toContainText('label:translate("nav.sales")')
      await click('Apply changes')
      await expect(page.getByRole('button', { name: 'Inspect translations' })).toBeVisible()
      await click('Inspect translations')
    }
    if (complex) {
      await expect(frame.locator('html')).toHaveAttribute('translate', 'no')
      const inferred = page.getByRole('region', { name: 'Rendered text' })
      await expect(inferred.getByText('Build your future')).toBeVisible()
      await frame
        .getByText('Build your future', { exact: true })
        .click({ position: { x: 10, y: 8 } })
      await click('Find in project')
      const matches = page.getByRole('dialog', { name: 'Repeated project text' })
      await expect(matches.getByText(/app\/layout.tsx/)).toBeVisible()
      await expect(matches.getByRole('checkbox')).not.toBeChecked()
      await click('Close repeated text')
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
      const heading = frame.getByRole('heading', { name: 'Lighting' })
      const candidates = page.getByRole('region', { name: 'Hardcoded text' })
      for (const label of ['Explore the collection', 'Start shopping', 'Get Hired Faster']) {
        const node =
          label === 'Get Hired Faster'
            ? frame.getByRole('heading', { name: label, exact: true })
            : frame.getByText(label, { exact: true })
        await expect(node).toBeVisible()
        await expect(candidates.getByRole('button', { name: new RegExp(label) })).toBeVisible()
        await expect(node).toHaveCSS('outline-style', 'dashed')
        await node.click()
        const dialog = page.getByRole('dialog')
        await expect(dialog.getByText(/app\/layout.tsx/).first()).toBeVisible()
        await dialog.getByRole('button', { name: 'Cancel' }).click()
      }
      await expect(candidates.getByRole('button', { name: /Lighting/ })).toBeVisible()
      await expect(heading).toHaveCSS('outline-style', 'dashed')
      await heading.evaluate((node) => node.parentElement.setAttribute('translate', 'no'))
      await expect(candidates.getByRole('button', { name: /Lighting/ })).toHaveCount(0)
      await expect(heading).not.toHaveCSS('outline-style', 'dashed')
      await heading.evaluate((node) => node.parentElement.removeAttribute('translate'))
      await expect(heading).toHaveCSS('outline-style', 'dashed')
      await heading.click()
      await expect(page.getByRole('dialog').getByLabel('Key', { exact: true })).toBeVisible()
      await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click()
    }
    await add.click()
    await expect(
      page
        .getByRole('region', { name: 'Translation inspector' })
        .getByText('actions.add', { exact: true }),
    ).toBeVisible()
    if (complex) {
      await frame.getByText(shared ? '25 000 jobs' : '25000 jobs', { exact: true }).click()
      const creator = page.getByRole('dialog', { name: 'Add key' })
      await expect(creator.getByLabel('Source expression for count')).toHaveValue(
        shared ? 'getHeroJobCount(jobFilters)' : 'jobsCount',
      )
      if (shared) {
        await expect(creator).toContainText('jobCountLabel')
        await expect(creator.getByLabel('Number formatting')).toHaveValue('keep')
        await creator.getByLabel('I confirm this expression returns a number').check()
      }
      await creator.getByLabel('Key').fill('hero.jobs')
      if (shared) {
        await creator
          .getByRole('group', { name: 'pl' })
          .getByRole('textbox', { name: 'other form' })
          .fill('ofert pracy')
        await click('Preview changes')
        await expect(creator.getByRole('alert')).toContainText(/Insert number.*pl/)
      }
      await creator
        .getByRole('group', { name: 'pl' })
        .getByRole('textbox', { name: 'other form' })
        .fill('# ofert pracy')
      await click('Create & replace')
      if (shared) await expect(creator).toContainText('const t = await getCopy()')
      await expect(creator).toContainText(
        shared
          ? "t('hero.jobs', { count: jobCount, formattedCount: formatJobCount(jobCount) })"
          : "t('hero.jobs', { count: jobsCount })",
      )
      await click('Apply changes')
      await expect(frame.locator('[data-i18n-key="hero.jobs"]')).toHaveText(
        shared ? '25 000 jobs' : '25,000 jobs',
        {
          timeout: 15000,
        },
      )
    }
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('pl')
    if (shared) {
      await expect(frame.locator('a[href="/sales"]')).toHaveText('Wyprzedaż', { timeout: 15000 })
      await expect(frame.locator('a[href="/new"]')).toHaveText('Latest products')
      await click('Project health')
      const dashboard = page.getByRole('dialog', { name: 'Project health' })
      const scope = dashboard.getByRole('combobox', { name: 'Migration scope' })
      await scope.selectOption('@workspace/packages/ui/')
      await expect(
        dashboard.getByRole('heading', { name: 'Ready to translate · packages/ui' }),
      ).toBeVisible()
      await expect(
        dashboard.getByRole('article').filter({ hasText: 'Latest products' }),
      ).toHaveCount(1)
      await expect(dashboard.getByRole('article').filter({ hasText: 'Shop sales' })).toHaveCount(0)
      await click('Close project health')
    }
    if (shared)
      await expect(frame.locator('[data-i18n-key="nav.home"]')).toHaveText('Strona sklepu', {
        timeout: 15000,
      })
    if (complex)
      await expect(frame.locator('[data-i18n-key="hero.jobs"]')).toHaveText(/25\s000 ofert pracy/, {
        timeout: 15000,
      })
    await expect(frame.getByRole('button', { name: 'Dodaj do koszyka' })).toBeVisible({
      timeout: 15000,
    })
    const compare = page.getByRole('button', { name: 'Compare languages' })
    await expect(compare).toBeVisible()
    const cookies = await page.context().cookies()
    await compare.click()
    const first = page.frameLocator('iframe[title="Preview 1"]')
    const second = page.frameLocator('iframe[title="Preview 2"]')
    await expect(first.getByRole('button', { name: 'Dodaj do koszyka' })).toBeVisible()
    await expect(second.getByRole('button', { name: 'Add to cart' })).toBeVisible()
    if (shared) {
      await expect(first.locator('a[href="/"]')).toHaveText('Strona sklepu')
      await expect(second.locator('a[href="/"]')).toHaveText('Store home')
    }
    await second.getByRole('link', { name: 'Desk lamp' }).click()
    await expect(page.getByRole('combobox', { name: 'Preview address' })).toHaveValue(
      '/products/lamp',
    )
    await expect(first.getByRole('button', { name: 'Dodaj do koszyka' })).toBeVisible()
    await expect(second.getByRole('button', { name: 'Add to cart' })).toBeVisible()
    await compare.click()
    await expect(frame.getByRole('button', { name: 'Dodaj do koszyka' })).toBeVisible()
    assert.deepEqual(await page.context().cookies(), cookies)
    if (shared) {
      const sibling = resolve(cwd, '../../packages/ui/shared/i18n/de-AT.json')
      mkdirSync(resolve(sibling, '..'), { recursive: true })
      const original = '{"home":"Startseite"}'
      writeFileSync(sibling, original)
      await click('Settings')
      await click('Languages')
      const settings = page.getByRole('dialog', { name: 'Settings' })
      await expect(settings.getByText('Default', { exact: true })).toBeVisible()
      const panel = settings.getByRole('region', { name: 'Project languages' })
      expect(
        await panel.evaluate((node) => node.clientWidth / node.parentElement.clientWidth),
      ).toBeGreaterThan(0.85)
      await click('Add language')
      await expect(settings.getByLabel('Language status')).toHaveValue('draft')
      await settings.getByLabel('Language status').selectOption('active')
      await settings.getByRole('searchbox').fill('Deutsch')
      await settings.getByRole('button', { name: /de-AT/ }).click()
      await click('Review changes')
      const file = resolve(cwd, 'shared/i18n/de-AT.json')
      await expect(settings).toContainText('shared/i18n/de-AT.json')
      assert.equal(existsSync(file), false)
      await click('Apply changes')
      await expect(settings.getByText('Language added')).toBeVisible()
      assert.deepEqual(JSON.parse(readFileSync(file, 'utf8')), {})
      assert.equal(readFileSync(sibling, 'utf8'), original)
      await click('Undo changes')
      assert.equal(readFileSync(sibling, 'utf8'), original)
      await expect(settings.getByRole('button', { name: 'Add language' })).toBeVisible()
      assert.equal(existsSync(file), false)
      await click('Add language')
      await settings.getByRole('searchbox').fill('de-AT')
      await settings.getByRole('button', { name: /de-AT/ }).click()
      await settings.getByLabel('Start from').selectOption('pl')
      await click('Review changes')
      await expect(settings).toContainText('Needs review')
      await click('Apply changes')
      await expect(settings.getByText('Draft created')).toBeVisible()
      await click('Keep changes')
      await expect(settings).toContainText('Restart required')
      assert.equal(JSON.parse(readFileSync(file, 'utf8')).nav.home, 'Strona sklepu')
      await click('Close settings')
    }
    if (shared) assert.deepEqual([...missing], [], 'Missing messages during live extraction')
  } catch (error) {
    console.error((await page.locator('body').innerText()).slice(-1800))
    throw error
  } finally {
    child.kill('SIGINT')
    await exit
    await browser.close()
  }
}

async function verifyDraft(cwd, env, fallback = false) {
  const config = JSON.parse(
    readFileSync(resolve(cwd, 'i18n-studio.config.ts'), 'utf8').replace('export default ', ''),
  )
  const origin = 'http://localhost:' + config.studioPort
  const browser = await chromium.launch()
  const child = spawn(
    process.execPath,
    [
      'node_modules/dev-i18n-studio/bin/dev-i18n-studio.mjs',
      'dev',
      '--',
      process.execPath,
      'node_modules/next/dist/bin/next',
      'dev',
      '--hostname',
      'localhost',
      '--port',
      new URL(config.appOrigin).port,
    ],
    { cwd, env: { ...env, HOME: cwd, USERPROFILE: cwd }, stdio: 'inherit' },
  )
  const exit = once(child, 'exit')
  try {
    await expect
      .poll(
        () =>
          fetch(config.appOrigin).then(
            (r) => r.status,
            () => 0,
          ),
        { timeout: 30000 },
      )
      .toBe(200)
    const page = await browser.newPage()
    await page.goto(origin)
    const frame = page.frameLocator('iframe[title="Application preview"]')
    const link = frame.locator('[data-i18n-key="nav.home"]')
    await expect(link).toHaveText('Store home', { timeout: 30000 })
    if (fallback) {
      await page.getByRole('combobox', { name: 'Preview language' }).selectOption('de-AT')
      await expect(frame.locator('a[href="/sales"]')).toHaveText('Wyprzedaż', { timeout: 15000 })
      await expect(link).toHaveText('Store home')
      await page.getByRole('button', { name: 'Inspect translations' }).click()
      await link.click()
      const inspector = page.getByRole('region', { name: 'Translation inspector' })
      await expect(inspector).toContainText('Fallback from en')
      await expect(inspector).toContainText('de-AT → pl → en')
      await expect(inspector.getByRole('button', { name: 'Add de-AT translation' })).toBeVisible()
      await inspector.getByLabel('Editing language').selectOption('en')
      await expect(inspector).toContainText('Fallback from en')
      return
    }
    await page.getByRole('combobox', { name: 'Preview language' }).selectOption('de-AT')
    await expect(link).toHaveText('Strona sklepu', { timeout: 20000 })
    const inspect = page.getByRole('button', { name: 'Inspect translations' })
    await inspect.click()
    await link.click()
    const editor = page.getByRole('textbox', { name: 'Translation', exact: true })
    await expect(editor).toHaveValue('Strona sklepu')
    await editor.fill('Startseite')
    await page.getByRole('button', { name: 'Save changes' }).click()
    await expect(link).toHaveText('Startseite', { timeout: 15000 })
    await inspect.click()
    const compare = page.getByRole('button', { name: 'Compare languages' })
    await compare.click()
    await page.getByLabel('Language for preview 2').selectOption('en')
    const german = page.frameLocator('iframe[title="Preview 1"]')
    const english = page.frameLocator('iframe[title="Preview 2"]')
    await expect(german.locator('a[href="/"]')).toHaveText('Startseite')
    await expect(english.locator('a[href="/"]')).toHaveText('Store home')
    await compare.click()
    await page.getByRole('button', { name: 'Settings', exact: true }).click()
    const dialog = page.getByRole('dialog', { name: 'Settings' })
    await dialog.getByRole('button', { name: 'Languages' }).click()
    const draft = dialog.getByRole('listitem').filter({ hasText: 'de-AT' })
    await expect(draft).toContainText('Draft')
    await draft.getByRole('button', { name: 'Activate' }).click()
    await expect(dialog).toContainText('saved catalogs')
    const report = dialog.getByRole('region', { name: 'Activation readiness' })
    await expect(report).toContainText('4 / 4 translated')
    await expect(report).toContainText('0 / 4 approved')
    expect(
      await report.evaluate((node) => node.clientWidth / node.parentElement.clientWidth),
    ).toBeGreaterThan(0.9)
    expect(
      await report
        .getByRole('progressbar')
        .evaluate((node) => node.clientWidth / node.parentElement.clientWidth),
    ).toBeGreaterThan(0.85)
    await expect(report).toContainText('Browser preference')
    const issues = report.getByText('Needs review (4)', { exact: true })
    await issues.press('Enter')
    await expect(report).toContainText('nav.home')
    await page.evaluate(axe.source)
    const violations = await page.evaluate(async () =>
      (
        await window.axe.run(document, {
          iframes: false,
          runOnly: {
            type: 'tag',
            values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'],
          },
        })
      ).violations.map((v) => v.id),
    )
    assert.deepEqual(violations, [])
    await issues.press('Enter')
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await expect(dialog.getByText('Language activated')).toBeVisible()
    await dialog.getByRole('button', { name: 'Undo changes' }).click()
    await expect(draft).toContainText('Draft')
    await dialog.getByRole('button', { name: 'Fallbacks' }).click()
    await dialog.getByLabel('Fallback for pl').selectOption('en')
    await expect(dialog).toContainText('pl → en')
    await expect(dialog.getByLabel('Fallback for en').locator('option[value="pl"]')).toBeDisabled()
    await dialog.getByLabel('Fallback for de-AT').selectOption('pl')
    await expect(dialog).toContainText('de-AT → pl → en')
    await dialog.getByRole('button', { name: 'Review changes' }).click()
    await dialog.getByRole('button', { name: 'Back' }).click()
    await expect(dialog).toContainText('de-AT → pl → en')
    await dialog.getByRole('button', { name: 'Review changes' }).click()
    await dialog.getByRole('button', { name: 'Apply changes' }).click()
    await dialog.getByRole('button', { name: 'Keep changes' }).click()
    await expect(dialog.getByRole('status')).toContainText('Restart Studio and Next.js')
  } finally {
    child.kill('SIGINT')
    await exit
    await browser.close()
  }
}

async function verifyProduction(cwd, env) {
  const port = await freePort()
  const server = spawn(
    process.execPath,
    ['node_modules/next/dist/bin/next', 'start', '--hostname', 'localhost', '--port', port],
    { cwd, env, stdio: 'inherit' },
  )
  const exit = once(server, 'exit')
  const origin = 'http://localhost:' + port
  try {
    await expect
      .poll(
        async () =>
          fetch(origin).then(
            (r) => r.status,
            () => 0,
          ),
        { timeout: 20000 },
      )
      .toBe(200)
    if (shared) {
      const result = await fetch(origin, {
        headers: { 'accept-language': 'de-AT', cookie: 'NEXT_LOCALE=de-AT' },
      })
      assert.equal(result.status, 200)
      assert.match(await result.text(), /lang="en"/)
    }
    for (const route of ['/', '/products/lamp', '/cart']) {
      for (const locale of ['en', 'pl']) {
        const response = await fetch(origin + route, { headers: { 'accept-language': locale } })
        assert.equal(response.status, 200)
        const html = await response.text()
        if (complex) {
          if (route === '/') assert.equal(response.headers.get('x-shop'), 'active')
          assert.match(html, /<title>Shop<\/title>/)
          if (shared) assert.match(html, locale === 'en' ? /Shop sales/ : /Wyprzedaż/)
          if (shared) assert.match(html, /Store home/)
          assert.match(
            html,
            locale === 'en' ? (shared ? /25 000 jobs/ : /25,000 jobs/) : /25\s000 ofert pracy/,
          )
          assert.ok(html.includes('lang="' + locale + '"'))
        }
        assert.doesNotMatch(html, /data-i18n-|i18n:select|__i18nSample/)
        if (route === '/cart') assert.match(html, /<label for="gift">Add to cart<\/label>/)
        else
          assert.ok(
            html.includes(
              locale === 'en'
                ? '<button>Add to cart</button>'
                : '<button>Dodaj do koszyka</button>',
            ),
            route + ' ' + locale + ' ' + html.match(/<button.*?<\/button>/)?.[0],
          )
      }
    }
  } finally {
    server.kill()
    await exit
  }
}

assert.ok(process.argv[2], 'Usage: node tests/cli/migration.mjs <archive.tgz>')
const archive = resolve(process.argv[2])
const temporary = mkdtempSync(resolve(tmpdir(), 'studio-shop-'))
const cwd = shared ? resolve(temporary, 'apps/main') : temporary
const env = {
  ...process.env,
  NEXT_TELEMETRY_DISABLED: '1',
  YARN_NODE_LINKER: 'node-modules',
  YARN_ENABLE_SCRIPTS: '0',
}
delete env.I18N_STUDIO_ORIGIN
const yarn = (...args) => execFileSync('yarn', args, { cwd, env, stdio: 'inherit' })
const cli = (...args) =>
  execFileSync(resolve(cwd, 'node_modules/.bin/dev-i18n-studio'), args, {
    cwd,
    env,
    encoding: 'utf8',
  })
try {
  cpSync(shop, cwd, { recursive: true })
  if (complex) prepareComplexShop(cwd, yarn)
  yarn('add', 'next-intl@4.17.2')
  yarn('add', '-D', 'dev-i18n-studio@file:' + archive)
  if (shared) {
    writeFileSync(
      resolve(temporary, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['apps/*', 'packages/*'] }),
    )
    for (const name of ['ui', 'icons']) {
      const dir = resolve(temporary, 'packages', name)
      mkdirSync(dir, { recursive: true })
      writeFileSync(resolve(dir, 'package.json'), JSON.stringify({ name: '@shop/' + name }))
    }
    symlinkSync(resolve(cwd, 'node_modules'), resolve(temporary, 'node_modules'), 'dir')
    writeFileSync(
      resolve(temporary, 'packages/ui/Nav.tsx'),
      '"use client"\nimport {memo} from "react"\nimport {useTranslations as useCopy} from "next-intl"\nexport function Footer(){const t=useCopy();return <footer>{t("actions.add")}</footer>}\nexport const Nav = memo(() => {const visible=[true].some(t=>t);const links=[{href:"/sales",label:"Shop sales"},{href:"/new",label:"Latest products"}];return <nav>{visible && <a href="/">Store home</a>}{links.map(item=><a key={item.href} href={item.href}>{item.label}</a>)}</nav>})',
    )
    const ui = resolve(cwd, 'features/ui.tsx')
    writeFileSync(
      resolve(cwd, 'features/stats.ts'),
      "export function getHeroJobCount(filters: number){return filters}\nexport function formatJobCount(count:number){return count.toLocaleString('sv-SE').replace(/\\s/g,' ')}",
    )
    writeFileSync(
      ui,
      "import {formatJobCount, getHeroJobCount} from './stats'\nimport {getTranslations as getCopy} from 'next-intl/server'\nexport async function Sidebar(){const t=await getCopy();return <aside>{t('actions.add')}</aside>}\n" +
        readFileSync(ui, 'utf8')
          .replace('export function Opportunities(){', 'export async function Opportunities(){')
          .replace(
            'const jobsCount = 25000',
            'const jobFilters = await Promise.resolve(25000)\n const jobCountLabel = `${formatJobCount(getHeroJobCount(jobFilters))} jobs`',
          )
          .replace(
            '<h3>{jobsCount} jobs</h3>',
            "<><p>Don't miss the latest vacancies.</p><h3>{jobCountLabel}</h3></>",
          ),
    )
    const layout = resolve(cwd, 'app/layout.tsx')
    writeFileSync(
      layout,
      "import {Nav} from '../../../packages/ui/Nav'\n" +
        readFileSync(layout, 'utf8').replace('<Opportunities/>', '<Nav/><Opportunities/>'),
    )
    const config = resolve(cwd, 'next.config.ts')
    writeFileSync(
      config,
      readFileSync(config, 'utf8').replace("join(__dirname, '.')", "join(__dirname, '../..')"),
    )
  }
  await migrate(cwd, env)
  if (shared) {
    const status = JSON.parse(cli('skills', 'doctor'))
    assert.deepEqual(status.targets, ['codex'])
    assert.deepEqual(status.issues, [])
  }
  if (shared) await verifyDraft(cwd, env)
  console.log(cli('doctor'))
  const report = JSON.parse(cli('report', '--format', 'json'))
  assert.equal(report.complete, true)
  assert.equal(report.issues.filter((i) => i.text === 'Add to cart').length, 1)
  cli('check', '--write-baseline', 'baseline.json')
  const check = () => cli('check', '--baseline', 'baseline.json')
  console.log(check())
  const cart = resolve(cwd, 'features/cart.tsx')
  writeFileSync(cart, read('features/cart.tsx').replace('Continue shopping', 'Back to shop'))
  assert.throws(check, (error) => error.status === 1 && error.stdout.includes('Back to shop'))
  writeFileSync(cart, read('features/cart.tsx'))
  console.log(check())
  if (shared) {
    for (const code of ['pl', 'de-AT']) {
      const path = resolve(cwd, 'shared/i18n/' + code + '.json')
      const data = JSON.parse(readFileSync(path, 'utf8'))
      delete data.nav.home
      writeFileSync(path, JSON.stringify(data))
    }
    await verifyDraft(cwd, env, true)
  }
  yarn('build')
  await verifyProduction(cwd, env)
  console.log('Shop migration passed')
} finally {
  rmSync(temporary, { recursive: true, force: true })
}
