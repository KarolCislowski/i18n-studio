import { checkAccessibility } from './accessibility'
import { createServer } from 'node:net'
import { createServer as httpServer } from 'node:http'
import { test, expect, type Page } from '@playwright/test'
import { execFileSync, spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  symlinkSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('plans a multilingual application without loading configuration or writing to the project @a11y', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-wizard-'))
  const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  const manifest = JSON.stringify({
    name: 'north-shop',
    packageManager: 'yarn@4.18.0',
    dependencies: { next: '^16.2.0', react: '^19.0.0' },
  })
  mkdirSync(join(cwd, 'src/app'), { recursive: true })
  writeFileSync(join(cwd, 'package.json'), manifest)
  writeFileSync(join(cwd, 'next.config.ts'), 'throw new Error("Do not execute the project")')
  for (const route of ['(store)/projects/[id]/page.tsx', 'api/cart/route.ts', 'pl/help/page.tsx']) {
    mkdirSync(join(cwd, 'src/app', route, '..'), { recursive: true })
    writeFileSync(join(cwd, 'src/app', route), 'throw Error("private source")')
  }
  writeFileSync(join(cwd, 'src/proxy.ts'), 'throw Error("private source")')
  const before = readdirSync(cwd, { recursive: true })
  const child = spawn(process.execPath, [cli, 'init', '--no-open'], { cwd })
  const exit = once(child, 'exit')
  let errors = ''
  child.stderr.on('data', (data) => {
    errors += data
  })
  try {
    const output = await Promise.race([
      once(child.stdout, 'data').then(([data]) => String(data)),
      exit.then(() => {
        throw new Error(errors)
      }),
    ])
    const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (!url) throw new Error(output)
    await page.goto(url)
    await expect(page.getByRole('heading', { name: 'north-shop' })).toBeVisible()
    const theme = page.getByRole('combobox', { name: 'Studio theme' })
    await expect(theme).toHaveValue('system', { timeout: 2000 })
    await theme.selectOption('dark')
    await expect(page.locator('html')).toHaveCSS('color-scheme', 'dark')
    await checkAccessibility(page, 'Dark setup')
    await theme.selectOption('system')
    await expect(page.getByText('App Router', { exact: true })).toBeVisible()
    await expect(page.getByText('Yarn', { exact: true })).toBeVisible()
    await expect(page.getByText('src/app', { exact: true })).toBeVisible()
    expect((await page.request.post(url + '/api/catalog')).status()).toBe(404)
    await checkAccessibility(page, 'Setup overview')
    await page.setViewportSize({ width: 375, height: 740 })
    await page.getByRole('button', { name: 'Continue' }).press('Enter')
    await expect(page.getByRole('heading', { name: 'Choose your languages' })).toBeFocused()
    await checkAccessibility(page, 'Language setup')
    await page.getByLabel('Source language').fill('en')
    await page.getByRole('button', { name: 'Polish', exact: true }).click()
    await expect(page.getByLabel('Additional languages')).toHaveValue('pl')
    await page.getByRole('button', { name: 'Polish', exact: true }).click()
    await expect(page.getByLabel('Additional languages')).toHaveValue('')
    await page.getByLabel('Additional languages').fill('pl, invalid_locale')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByRole('alert')).toContainText('invalid_locale')
    await page.getByLabel('Additional languages').fill('pl, sv, PL')
    await page.getByLabel('Default language').selectOption('pl')
    await page.getByRole('radio', { name: /User profile/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByRole('heading', { name: 'Review your plan' })).toBeVisible()
    const result = page.getByRole('status', { name: 'Selected language' })
    await expect(result).toContainText('Polish (pl)')
    await checkAccessibility(page, 'Review plan')
    await page.getByLabel('Browser languages').fill('sv-SE, en')
    await expect(result).toContainText('Swedish (sv)')
    await page.getByLabel('Remembered language').selectOption('en')
    await expect(result).toContainText('English (en)')
    await page.getByLabel('Signed in').check()
    await expect(
      page.getByText('src/shared/i18n/getProfileLocale.ts', { exact: true }),
    ).toBeVisible()
    await page.getByLabel('Profile language').selectOption('sv')
    await expect(result).toContainText('Swedish (sv)')
    await page.getByLabel('Signed in').uncheck()
    await expect(result).toContainText('English (en)')
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(page.getByLabel('Default language')).toHaveValue('pl')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await page.getByLabel('Remembered language').selectOption('sv')
    await expect(result).toContainText('Swedish (sv)')
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    const downloading = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download plan' }).click()
    const file = await downloading
    expect(JSON.parse(readFileSync(await file.path(), 'utf8'))).toEqual({
      version: 1,
      sourceLocale: 'en',
      defaultLocale: 'pl',
      locales: ['en', 'pl', 'sv'],
      strategy: 'profile',
    })
    await page.getByRole('button', { name: 'Back' }).click()
    await page.getByRole('radio', { name: /URL prefix/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByLabel('Signed in')).toHaveCount(0)
    await page.getByLabel('Browser languages').fill('en-GB')
    await expect(result).toContainText('/en/projects/13324')
    await page.getByLabel('URL prefix').selectOption('pl')
    await expect(result).toContainText('/pl/projects/13324')
    await expect(result).toContainText('address')
    await expect(page.getByRole('heading', { name: 'URL migration preview' })).toBeVisible()
    await expect(page.getByText('/pl/projects/[id]', { exact: true })).toBeVisible()
    await page.getByLabel('Preview language').selectOption('sv')
    await expect(page.getByText('/sv/projects/[id]', { exact: true })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Apply changes' })).toHaveCount(0)
    await page.getByLabel('Filter routes').selectOption('review')
    await expect(page.getByText('/pl/help', { exact: true })).toBeVisible()
    await expect(page.getByText('/sv/projects/[id]', { exact: true })).toHaveCount(0)
    const routeDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download route plan' }).click()
    const migration = JSON.parse(readFileSync(await (await routeDownload).path(), 'utf8'))
    expect(migration.prefix).toBe('always')
    expect(migration.routes).toHaveLength(3)
    expect(migration.routes).toContainEqual(
      expect.objectContaining({ action: 'keep', current: '/api/cart' }),
    )
    expect(JSON.stringify(migration)).not.toContain('private source')
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    const articles = join(cwd, 'src/app/articles')
    for (let i = 0; i < 21; i++) {
      const dir = join(articles, String(i))
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'page.tsx'), '')
    }
    await page.getByRole('button', { name: 'Scan routes again' }).click()
    await expect(page.locator('.route-list details')).toHaveCount(20)
    await page.getByRole('button', { name: 'Next routes' }).click()
    await expect(page.locator('.route-list details')).toHaveCount(4)
    await page.getByLabel('Search routes').fill('articles/20')
    await expect(page.getByText('/articles/20', { exact: true })).toBeVisible()
    await expect(page.locator('.route-list details')).toHaveCount(1)
    rmSync(articles, { recursive: true })
    await page.getByRole('button', { name: 'Back' }).click()
    const prefixMode = page.getByLabel('Prefix policy')
    await expect(prefixMode).toHaveValue('always')
    await prefixMode.selectOption('as-needed')
    await page.getByLabel('Site domain').fill('store.example')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await page.getByLabel('Remembered language').selectOption('sv')
    await expect(result.locator('code')).toHaveText('/projects/13324')
    await expect(result).toContainText('Polish (pl)')
    await page.getByLabel('URL prefix').selectOption('pl')
    await expect(result).toContainText('redundant')
    await page.getByLabel('URL prefix').selectOption('en')
    await expect(result.locator('code')).toHaveText('/en/projects/13324')
    const projectRoute = page.locator('.route-list details').filter({ hasText: '/projects/[id]' })
    await expect(projectRoute.locator('summary code')).toHaveText('/projects/[id]')
    await page.getByLabel('Preview language').selectOption('sv')
    await expect(projectRoute.locator('summary code').last()).toHaveText('/sv/projects/[id]')
    await projectRoute.locator('summary').click()
    await expect(projectRoute).toContainText('Canonical')
    await expect(projectRoute).toContainText('https://store.example/sv/projects/[id]')
    await expect(projectRoute).toContainText('x-default')
    await expect(projectRoute).toContainText('308')
    await expect(page.getByText('Keep src/proxy.ts first.', { exact: false })).toBeVisible()
    const sample = page.getByLabel('Test request path')
    await sample.fill('/pl/projects/123?tab=files')
    const decision = page.getByRole('status', { name: 'Proxy decision' })
    await expect(decision).toContainText('308 → /projects/123?tab=files')
    await page.getByLabel('Existing proxy result').selectOption('handled')
    await expect(decision).toContainText('Keep the existing response')
    await page.getByLabel('Existing proxy result').selectOption('continue')
    await sample.fill('/api/cart')
    await expect(decision).toContainText('Skip language routing')
    for (const name of ['Download plan', 'Download route plan']) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name, exact: true }).click()
      const draft = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
      expect(draft).toMatchObject({ prefix: 'as-needed', strategy: 'url', defaultLocale: 'pl' })
      if (name === 'Download route plan')
        expect(draft.proxy).toMatchObject({ mode: 'compose', files: ['src/proxy.ts'] })
      if (name === 'Download route plan')
        expect(draft.routes).toContainEqual(
          expect.objectContaining({
            defaultTarget: '/projects/[id]',
            defaultRedirect: { from: '/pl/projects/[id]', to: '/projects/[id]' },
          }),
        )
    }
    await page.getByRole('button', { name: 'Back' }).click()
    await expect(prefixMode).toHaveValue('as-needed')
    const base = page.getByLabel('Base path')
    await base.fill('/../invalid')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByRole('alert')).toContainText('base path')
    await base.fill('/portal')
    await prefixMode.selectOption('domain')
    for (const [code, host] of [
      ['en', 'shop.example'],
      ['pl', 'SHOP.EXAMPLE'],
      ['sv', 'shop.se'],
    ] as const)
      await page.getByLabel('Domain for ' + code, { exact: true }).fill(host)
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByRole('alert')).toContainText('unique')
    await page.getByLabel('Domain for pl', { exact: true }).fill('shop.pl')
    await page.getByRole('button', { name: 'Add segment' }).click()
    await page.getByLabel('Original segment').fill('projects')
    await page.getByLabel('Segment for pl', { exact: true }).fill('projekty')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(result.locator('code')).toHaveText('https://shop.pl/portal/projekty/13324')
    await page.getByLabel('Visit domain').selectOption({ label: 'shop.se' })
    await expect(result.locator('code')).toHaveText('https://shop.se/portal/projects/13324')
    await expect(
      page.getByText('https://shop.pl/portal/projekty/[id]', { exact: true }),
    ).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    for (const name of ['Download plan', 'Download route plan']) {
      const download = page.waitForEvent('download')
      await page.getByRole('button', { name, exact: true }).click()
      const draft = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
      expect(draft).toMatchObject({
        prefix: 'domain',
        basePath: '/portal',
        domains: { pl: 'shop.pl' },
        slugs: { pl: { projects: 'projekty' } },
      })
    }
    await page.getByRole('button', { name: 'Back' }).click()
    await page.getByRole('radio', { name: /Browser preference/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByLabel('URL prefix')).toHaveCount(0)
    await page.getByLabel('Browser languages').fill('en;q=0.1, sv-SE;q=0.8')
    await expect(result).toContainText('Swedish (sv)')
    await expect(result.locator('code')).toHaveText('/projects/13324')
    await expect(page.getByText('yarn add next-intl@^4', { exact: true })).toBeVisible()
    await expect(page.getByText('Create yarn.lock', { exact: true })).toBeVisible()
    await expect(page.getByText('Yarn 4.18.0', { exact: true })).toBeVisible()
    await page.getByText("Why can't Studio install this automatically?").click()
    await expect(
      page.getByText(/Yarn 4 requires a stable 4.x release starting at 4.18.0/),
    ).toBeVisible()
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
    await page.getByRole('button', { name: 'Copy command' }).click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('yarn add next-intl@^4')
    await page.getByText('src/shared/i18n/request.ts', { exact: true }).click()
    await expect(page.locator('pre').filter({ hasText: 'getRequestConfig' })).toContainText(
      'accept-language',
    )
    const previewDownload = page.waitForEvent('download')
    await page.getByRole('button', { name: 'Download file preview' }).click()
    const preview = JSON.parse(readFileSync(await (await previewDownload).path(), 'utf8'))
    expect(preview.files).toContainEqual({
      action: 'Create',
      path: 'src/shared/i18n/pl.json',
      content: '{}\n',
    })
    expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(manifest)
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    expect(preview.dependency.action).toBe('Add')
    const installed = JSON.parse(manifest)
    installed.dependencies['next-intl'] = '^3'
    writeFileSync(join(cwd, 'package.json'), JSON.stringify(installed))
    await page.getByRole('button', { name: 'Check dependencies again' }).click()
    await expect(page.getByText(/Check the existing translation dependencies/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Check dependencies again' })).toBeVisible()
    installed.dependencies['next-intl'] = '^4'
    writeFileSync(join(cwd, 'package.json'), JSON.stringify(installed))
    writeFileSync(join(cwd, 'yarn.lock'), '')
    await page.getByRole('button', { name: 'Check dependencies again' }).click()
    await expect(page.getByText('next-intl is already declared.', { exact: false })).toBeVisible()
    await expect(page.getByText('yarn add next-intl@^4', { exact: true })).toHaveCount(0)
    await expect(page.getByText('en, pl, sv', { exact: true })).toBeVisible()
  } finally {
    if (child.exitCode === null) child.kill('SIGTERM')
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('recovers setup after a CLI restart and protects edits and newer changes', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-apply-'))
  const layout =
    'export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}'
  mkdirSync(join(cwd, 'app'))
  writeFileSync(join(cwd, 'app/layout.tsx'), layout)
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'fika', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  mkdirSync(join(cwd, 'server'))
  writeFileSync(
    join(cwd, 'server/session.ts'),
    "throw Error('do not run'); export async function getUserLocale():Promise<string|null>{ return null }\nexport async function saveUserLocale(locale:string):Promise<boolean>{return false}",
  )
  const before = readdirSync(cwd, { recursive: true })
  const home = mkdtempSync(join(tmpdir(), 'studio-home-'))
  const start = () =>
    spawn(
      process.execPath,
      [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
      {
        cwd,
        env: { ...process.env, HOME: home, USERPROFILE: home },
      },
    )
  let child = start()
  let exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    const url = String(data).trim().split(' ').at(-1)!
    const localUrl = url.replace('127.0.0.1', 'localhost')
    expect((await page.goto(localUrl))?.status()).toBe(200)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Polish', exact: true }).click()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByText(/eight skills/i)).toBeVisible({ timeout: 2000 })
    await page.getByRole('checkbox', { name: /Codex/ }).check()
    await expect(
      page.getByText('.agents/skills/i18n-studio-audit/SKILL.md', { exact: true }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Skip agent integration' }).click()
    await expect(page.getByRole('checkbox', { name: /Codex/ })).not.toBeChecked()
    await page.getByRole('checkbox', { name: /Claude Code/ }).check()
    await expect(
      page.getByText('.claude/skills/i18n-studio-audit/SKILL.md', { exact: true }),
    ).toBeVisible()
    await page.getByText('app/layout.tsx', { exact: true }).click()
    await expect(page.locator('del')).toContainText('lang="en"')
    await expect(page.locator('details[open] ins')).toContainText('lang={locale}')
    expect((await page.request.post(url + '/api/setup/apply', { data: {} })).status()).toBe(403)
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    await page.getByRole('button', { name: 'Apply changes' }).click()
    await expect(page.getByRole('button', { name: 'Undo changes' })).toBeVisible()
    expect(readFileSync(join(cwd, '.claude/skills/i18n-studio-audit/SKILL.md'), 'utf8')).toContain(
      'i18n-studio-audit',
    )
    await expect(page.getByRole('heading', { name: 'Integration checks' })).toBeVisible()
    await expect(
      page.getByText('Could not verify next-intl 4 in local node_modules.'),
    ).toBeVisible()
    mkdirSync(join(cwd, 'node_modules/next-intl'), { recursive: true })
    writeFileSync(
      join(cwd, 'node_modules/next-intl/package.json'),
      '{"name":"next-intl","version":"4.17.3"}',
    )
    await page.getByRole('button', { name: 'Run checks again' }).click()
    await expect(page.getByText('All checks passed.')).toBeVisible()
    rmSync(join(cwd, 'node_modules'), { recursive: true })
    expect(readFileSync(join(cwd, 'app/layout.tsx'), 'utf8')).toContain('NextIntlClientProvider')
    child.kill('SIGTERM')
    await exit
    child = start()
    exit = once(child, 'exit')
    const [restarted] = await once(child.stdout, 'data')
    await page.goto(String(restarted).trim().split(' ').at(-1)!)
    await expect(page.getByRole('heading', { name: 'Previous setup found' })).toBeVisible()
    await expect(page.getByText('shared/i18n/pl.json', { exact: true })).toBeVisible()
    const catalog = join(cwd, 'shared/i18n/pl.json')
    await expect(
      page.getByText('Could not verify next-intl 4 in local node_modules.'),
    ).toBeVisible()
    writeFileSync(catalog, '{"label":"Zapisz"}')
    await page.getByRole('button', { name: 'Run checks again' }).click()
    await expect(page.getByText('Edited JSON object')).toBeVisible()
    await page.getByRole('button', { name: 'Undo changes' }).click()
    await expect(page.getByRole('status')).toContainText('shared/i18n/pl.json')
    expect(readFileSync(catalog, 'utf8')).toContain('Zapisz')
    writeFileSync(catalog, '{}\n')
    const stale = await page.context().newPage()
    await stale.goto(page.url())
    await stale.getByRole('button', { name: 'Undo changes' }).waitFor()
    await page.reload()
    await page.getByRole('button', { name: 'Undo changes' }).click()
    await expect(page.getByText('Changes undone.')).toBeVisible()
    expect(readFileSync(join(cwd, 'app/layout.tsx'), 'utf8')).toBe(layout)
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: /User profile/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await page.getByRole('button', { name: 'Apply changes' }).click()
    await page.getByRole('button', { name: 'Undo changes' }).waitFor()
    await expect(page.getByText('Connect your session', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByText('Connect your session', { exact: true })).toBeVisible()
    expect(readFileSync(join(cwd, 'shared/i18n/request.ts'), 'utf8')).toContain(
      'await getProfileLocale()',
    )
    await stale.getByRole('button', { name: 'Undo changes' }).click()
    await expect(
      stale.getByText('The setup has changed. Reload this page before continuing.'),
    ).toBeVisible()
    await stale.close()
    writeFileSync(join(cwd, 'app/layout.tsx'), layout)
    rmSync(join(cwd, 'shared'), { recursive: true })
    rmSync(join(cwd, 'next.config.ts'))
    await page.reload()
    await expect(
      page.getByRole('heading', { name: 'Project files already restored' }),
    ).toBeVisible()
    await page.getByRole('button', { name: 'Start fresh' }).click()
    await expect(page.getByRole('status')).toContainText('Project files unchanged')
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('radio', { name: /User profile/ }).check()
    const lookup = page.getByLabel('Profile language function')
    await expect(lookup).toHaveValue('')
    const writer = page.getByLabel('Save profile language')
    await expect(writer).toBeDisabled()
    await lookup.selectOption({ label: 'getUserLocale · server/session.ts' })
    await expect(writer).toHaveValue('')
    await writer.selectOption({ label: 'saveUserLocale · server/session.ts' })
    await page.getByLabel('Additional languages').fill('en-x-custom')
    await page.getByRole('button', { name: 'Review plan' }).click()
    await page.getByText('shared/i18n/saveProfileLocale.ts', { exact: true }).click()
    await expect(page.locator('details[open]')).toContainText('saveUserLocale as writeLocale')
    await page.getByText('shared/i18n/saveProfileLocale.ts', { exact: true }).click()
    await page.getByText('shared/i18n/getProfileLocale.ts', { exact: true }).click()
    await expect(page.locator('details[open]')).toContainText('getUserLocale as readLocale')
    await page.getByRole('button', { name: 'Apply changes' }).click()
    await expect(page.getByRole('heading', { name: 'Integration checks' })).toBeVisible()
    await expect(page.getByText('Connect your session', { exact: true })).toHaveCount(0)
    expect(readFileSync(join(cwd, 'shared/i18n/getProfileLocale.ts'), 'utf8')).toContain(
      '../../server/session',
    )
    const openStudio = page.getByRole('link', { name: 'Open in Studio' })
    await expect(openStudio).toBeVisible()
    await page.getByRole('button', { name: 'Keep changes' }).click()
    await page.getByRole('button', { name: 'Forget undo history' }).click()
    await expect(page.getByText('Changes kept.')).toBeVisible()
    await page.reload()
    await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
    await expect(page.getByRole('heading', { name: 'Integration checks' })).toHaveCount(0)
    await expect(page.getByText('Already configured')).toBeVisible()
    await openStudio.click()
    await expect(page.getByRole('button', { name: 'Add key' })).toBeVisible()
    const origin = new URL(page.url()).origin
    const extract = await page.request.post(origin + '/api/catalog', {
      headers: { origin },
      data: { operation: 'extract' },
    })
    expect(extract.status()).toBe(403)
    const inspection = await page.request.post(origin + '/api/catalog', {
      headers: { origin },
      data: { operation: 'inspectSource', location: {} },
    })
    expect(inspection.status()).toBe(403)
    await expect(page.getByRole('button', { name: 'Current view' })).toHaveCount(0)
    await expect(page.locator('iframe')).toHaveCount(0)
    await page.getByRole('button', { name: 'Add key' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Key').fill('homepage.title')
    await expect(dialog.getByLabel('en-x-custom translation')).toBeVisible()
    await dialog.getByLabel('English translation').fill('Welcome')
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
    await page.reload()
    await expect(page.getByRole('button', { name: 'homepage.title' })).toBeVisible()
    await page.getByRole('link', { name: 'Back to setup' }).click()
    await expect(openStudio).toBeVisible()
    child.kill('SIGTERM')
    await exit
    child = start()
    exit = once(child, 'exit')
    const [reopened] = await once(child.stdout, 'data')
    await page.goto(String(reopened).trim().split(' ').at(-1)!)
    await expect(openStudio).toBeVisible()
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByRole('button', { name: 'Apply changes' })).toHaveCount(0)
    expect(JSON.parse(readFileSync(join(cwd, 'shared/i18n/en.json'), 'utf8'))).toEqual({
      homepage: { title: 'Welcome' },
    })
    expect(readFileSync(join(cwd, 'app/layout.tsx'), 'utf8')).toContain('NextIntlClientProvider')
  } finally {
    child.kill('SIGTERM')
    await exit
    rmSync(home, { recursive: true, force: true })
    rmSync(cwd, { recursive: true, force: true })
  }
})

for (const { interrupt, binary, version, lock } of [
  { interrupt: false, binary: 'pnpm', version: '12.18.0', lock: 'pnpm-lock.yaml' },
  { interrupt: true, binary: 'pnpm', version: '12.18.0', lock: 'pnpm-lock.yaml' },
  { interrupt: false, binary: 'yarn', version: '4.18.0', lock: 'yarn.lock' },
  { interrupt: true, binary: 'npm', version: '11.20.0', lock: 'package-lock.json' },
  { interrupt: false, binary: 'npm', version: '11.20.0', lock: 'package-lock.json' },
])
  test(
    interrupt
      ? `restores package files after a terminated CLI during ${binary} install`
      : `asks before installing with ${binary} and keeps the selected languages`,
    async ({ page }) => {
      const yarn = binary === 'yarn'
      const cwd = mkdtempSync(join(tmpdir(), 'studio-install-'))
      mkdirSync(join(cwd, 'app'))
      writeFileSync(
        join(cwd, 'app/layout.tsx'),
        'export default function Layout({children}:{children:React.ReactNode}) {return <html><body>{children}</body></html>}',
      )
      writeFileSync(join(cwd, 'tsconfig.json'), '{}')
      const manifest = JSON.stringify({
        name: 'fika',
        packageManager: binary + '@' + version,
        dependencies: { next: '^16' },
      })
      writeFileSync(join(cwd, 'package.json'), manifest)
      if (yarn) writeFileSync(join(cwd, '.yarnrc.yml'), 'nodeLinker: node-modules')
      const home = mkdtempSync(join(tmpdir(), 'studio-install-home-'))
      const bin = join(cwd, 'bin')
      mkdirSync(bin)
      writeFileSync(
        join(bin, binary),
        `#!/usr/bin/env node
const fs=require('node:fs')
const yarn=process.argv[1].endsWith('/yarn')
if(process.argv[2]==='--version'){console.log('${version}');process.exit(0)}
if(yarn && process.env.YARN_ENABLE_SCRIPTS!=='false') process.exit(1)
if(!yarn && !process.argv.includes('--ignore-scripts'))process.exit(1)
if(process.argv[2]==='add'||process.argv.includes('--package-lock-only')){
 const pkg=JSON.parse(fs.readFileSync('package.json','utf8'))
 pkg.dependencies['next-intl']=yarn?'^4':'^4.17.2'
 fs.writeFileSync('package.json',JSON.stringify(pkg))
 fs.writeFileSync('${lock}', '${binary}'==='npm'?JSON.stringify({lockfileVersion:3,packages:{'':{dependencies:pkg.dependencies},'node_modules/next-intl':{version:'4.17.2'}}}):'lock')
} else if(process.argv[2]==='install'){
 if(process.env.TEST_STOP==='yes'){
   fs.writeFileSync('ready','yes')
   setTimeout(()=>process.exit(1),2000)
 }else{
 fs.mkdirSync('node_modules/next-intl',{recursive:true})
 fs.writeFileSync('node_modules/next-intl/package.json',JSON.stringify({name:'next-intl',version:'4.17.2'}))
 fs.writeFileSync('ran-install','yes')
 }
}else process.exit(1)
`,
        { mode: 0o755 },
      )
      const start = () =>
        spawn(
          process.execPath,
          [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
          {
            cwd,
            env: {
              ...process.env,
              HOME: home,
              USERPROFILE: home,
              TEST_STOP: interrupt ? 'yes' : 'no',
              PATH: bin + ':' + process.env.PATH,
            },
          },
        )
      let child = start()
      let exit = once(child, 'exit')
      try {
        const [data] = await once(child.stdout, 'data')
        await page.goto(String(data).trim().split(' ').at(-1)!)
        for (const name of ['Continue', 'Polish', 'Review plan'])
          await page.getByRole('button', { name, exact: true }).click()
        await page.getByRole('button', { name: 'Install dependencies' }).click()
        await expect(
          page.getByRole('heading', {
            name: 'Install next-intl 4 with ' + (yarn ? 'Yarn' : binary) + '?',
          }),
        ).toBeVisible()
        await expect(page.locator('.confirm-install')).toContainText(lock)
        await page.getByRole('button', { name: 'Cancel' }).click()
        expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(manifest)
        await page.getByRole('button', { name: 'Install dependencies' }).click()
        await page.getByRole('button', { name: 'Confirm installation' }).click()
        if (interrupt) {
          await expect.poll(() => readdirSync(cwd)).toContain('ready')
          child.kill('SIGKILL')
          await exit
          expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toContain('next-intl')
          child = start()
          exit = once(child, 'exit')
          const [address] = await once(child.stdout, 'data')
          await page.goto(String(address).trim().split(' ').at(-1)!)
          await expect(
            page.getByRole('heading', { name: 'Installation interrupted' }),
          ).toBeVisible()
          await page.getByRole('button', { name: 'Restore package files' }).click()
          await expect(page.getByText(/Package files restored/)).toContainText(binary + ' install')
          expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(manifest)
          expect(readdirSync(cwd)).not.toContain(lock)
          return
        }
        await expect(page.getByRole('button', { name: 'Apply changes' })).toBeVisible()
        await expect(page.getByText('en, pl', { exact: true })).toBeVisible()
        expect(readFileSync(join(cwd, 'ran-install'), 'utf8')).toBe('yes')
      } finally {
        child.kill('SIGTERM')
        await exit
        rmSync(home, { recursive: true, force: true })
        rmSync(cwd, { recursive: true, force: true })
      }
    },
  )

test('reviews, applies and undoes a prefix migration without sending page bodies to the wizard', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-prefix-'))
  const home = mkdtempSync(join(tmpdir(), 'studio-home-'))
  mkdirSync(join(cwd, 'src/app'), { recursive: true })
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'route-demo', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'src/app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}) {return <html><body>{children}</body></html>}',
  )
  const source = 'export default function Page(){return <h1>Private title</h1>}'
  writeFileSync(join(cwd, 'src/app/page.tsx'), source)
  const before = readdirSync(cwd, { recursive: true }).sort()
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: home, USERPROFILE: home } },
  )
  const exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1)!)
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByLabel('Additional languages').fill('pl')
    await page.getByRole('radio', { name: /URL prefix/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await page.getByRole('button', { name: 'Review file migration' }).click()
    await expect(
      page.getByText('src/app/[locale]/page.tsx', { exact: true }).filter({ visible: true }),
    ).toBeVisible()
    await expect(page.locator('body')).not.toContainText('Private title')
    const apply = page.getByRole('button', { name: 'Apply URL migration' })
    await expect(apply).toBeDisabled()
    expect(readdirSync(cwd, { recursive: true }).sort()).toEqual(before)
    await page.getByLabel('I reviewed the file moves').check()
    await apply.click()
    await expect(page.getByRole('link', { name: 'Open in Studio' })).toBeVisible()
    expect(readFileSync(join(cwd, 'src/app/[locale]/page.tsx'), 'utf8')).toBe(source)
    await page.reload()
    await page.getByRole('button', { name: 'Undo changes' }).click()
    await expect(page.getByText('Changes undone.')).toBeVisible()
    expect(readdirSync(cwd, { recursive: true }).sort()).toEqual(before)
  } finally {
    child.kill('SIGTERM')
    await exit
    rmSync(home, { recursive: true, force: true })
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('simulates route rules, exports only settings and prevents partial writes', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-rules-'))
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'sample', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}) {return <html><body>{children}</body></html>}',
  )
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    await page.setViewportSize({ width: 375, height: 812 })
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1) ?? '')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Continue').click()
    await page.getByLabel('Additional languages').fill('pl, sv')
    await page.getByText('Route rules', { exact: true }).click()
    await button('Add rule').click()
    await button('Review plan').click()
    await expect(page.getByRole('alert')).toContainText('path')
    await page.getByLabel('Path 1').fill('/app')
    await page.getByLabel('Strategy 1').selectOption('profile')
    await button('Add rule').click()
    await page.getByLabel('Path 2').fill('/app/admin')
    await page.getByLabel('Strategy 2').selectOption('fixed')
    await page.getByLabel('Fixed language 2').selectOption('sv')
    await button('Add rule').click()
    await page.getByLabel('Path 3').fill('/products')
    await page.getByLabel('Strategy 3').selectOption('url')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375)
    await button('Review plan').click()
    await expect(button('Apply changes')).toHaveCount(0)
    const path = page.getByLabel('Visit path')
    const result = page.getByLabel('Selected language')
    await path.fill('/app/42')
    await page.getByLabel('Remembered language').selectOption('pl')
    await page.getByLabel('Signed in').check()
    await page.getByLabel('Profile language').selectOption('en')
    await expect(result).toContainText('English')
    await path.fill('/app/admin/users')
    await expect(result).toContainText('Swedish')
    await path.fill('/application')
    await expect(result).toContainText('Polish')
    await path.fill('/products/132')
    await page.getByLabel('URL prefix').selectOption('sv')
    await expect(result).toContainText('/sv/products/132')
    const download = page.waitForEvent('download')
    await button('Download plan').click()
    const plan = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
    expect(plan.routeRules).toEqual([
      { path: '/app', scope: 'section', strategy: 'profile' },
      { path: '/app/admin', scope: 'section', strategy: 'fixed', locale: 'sv' },
      { path: '/products', scope: 'section', strategy: 'url' },
    ])
    expect(JSON.stringify(plan)).not.toContain('132')
    await button('Back').click()
    await expect(page.getByLabel('Path 1')).toHaveValue('/app')
    await page.getByRole('radio', { name: /URL prefix/ }).check()
    await page.getByLabel('Base path').fill('/store')
    await page.getByLabel('Scope 2').selectOption('exact')
    await button('Review plan').click()
    await expect(button('Review file migration')).toHaveCount(0)
    await path.fill('/app/admin')
    await expect(result).toContainText('/store/app/admin')
    await expect(result).toContainText('Swedish')
    await path.fill('/app/admin/users')
    await expect(result).toContainText('English')
    await path.fill('/products/132')
    await expect(result).toContainText('/store/en/products/132')
    await button('Back').click()
    await page.getByRole('radio', { name: /Browser preference/ }).check()
    for (const n of [3, 2, 1]) await button('Remove rule ' + n).click()
    await button('Review plan').click()
    await expect(button('Apply changes')).toBeVisible()
    expect(readdirSync(join(cwd, 'app'))).toEqual(['layout.tsx'])
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

async function withRouteEditor(page: Page, run: () => Promise<void>) {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-starter-'))
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'sample', dependencies: { next: '^16' } }),
  )
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    await page.setViewportSize({ width: 375, height: 812 })
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1) ?? '')
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Continue').click()
    await page.getByLabel('Additional languages').fill('pl, sv')
    await page.getByText('Route rules', { exact: true }).click()
    await run()
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
}

test('merges starter rules and simulates a custom priority list without exporting visitor data', async ({
  page,
}) => {
  await withRouteEditor(page, async () => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await expect(page.getByLabel('Starter preset')).toBeVisible()
    await button('Add rule').click()
    await page.getByLabel('Path 1').fill('/login')
    await page.getByLabel('Strategy 1').selectOption('fixed')
    await page.getByLabel('Starter preset').selectOption('SaaS')
    await button('Add suggested rules').click()
    await expect(button('Add suggested rules')).toBeDisabled()
    await expect(page.getByLabel('Strategy 1')).toHaveValue('fixed')
    await expect(page.getByLabel('Path 2')).toHaveValue('/app')
    const rule = page.getByRole('group', { name: 'Rule 2', exact: true })
    await rule.getByRole('button', { name: 'Add source' }).click()
    await rule.getByLabel('Custom source name').fill('region')
    await rule.getByRole('button', { name: 'Move up' }).last().click()
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375)
    await button('Review plan').click()
    await page.getByLabel('Visit path').fill('/app/42')
    await expect(page.getByLabel('Priority order')).toHaveText(
      'Organization language → User profile → Remembered language → region → Browser languages → Default language',
    )
    await page.getByLabel('Organization language').selectOption('sv')
    await page.getByLabel('Signed in').check()
    await page.getByLabel('Profile language').selectOption('pl')
    const result = page.getByLabel('Selected language')
    await expect(result).toContainText('Swedish')
    await page.getByLabel('Organization language').selectOption('')
    await expect(result).toContainText('Polish')
    await page.getByLabel('Signed in').uncheck()
    await page.getByLabel('Custom language from region').selectOption('sv')
    await page.getByLabel('Browser languages').fill('pl-PL')
    await expect(result).toContainText('Swedish')
    await expect(result).toContainText('region')
    const download = page.waitForEvent('download')
    await button('Download plan').click()
    const plan = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
    expect(plan.routeRules[1]).toEqual({
      path: '/app',
      scope: 'section',
      strategy: 'priority',
      sources: ['tenant', 'profile', 'cookie', 'custom:region', 'browser'],
    })
    expect(JSON.stringify(plan)).not.toContain('pl-PL')
    await expect(button('Apply changes')).toHaveCount(0)
  })
})

test('simulates explicit switches across login and organization changes without leaking visit data', async ({
  page,
}) => {
  await withRouteEditor(page, async () => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.getByLabel('Starter preset').selectOption('SaaS')
    await button('Add suggested rules').click()
    const setting = page.getByLabel('Language switcher 2')
    await expect(setting).toHaveValue('')
    await setting.selectOption('adaptive')
    await button('Review plan').click()
    const path = page.getByLabel('Visit path')
    const choice = page.getByLabel('Switch language')
    const apply = button('Simulate switch')
    await expect(choice).toHaveCount(0)
    await path.fill('/app/orders')
    await choice.selectOption('pl')
    await apply.click()
    const cookie = page.getByLabel('Remembered language')
    const profile = page.getByLabel('Profile language')
    const result = page.getByLabel('Selected language')
    await expect(cookie).toHaveValue('pl')
    await page.getByLabel('Signed in').check()
    await expect(profile).toHaveValue('')
    await choice.selectOption('sv')
    await apply.click()
    await expect(profile).toHaveValue('sv')
    await expect(cookie).toHaveValue('pl')
    await page.getByLabel('Organization language').selectOption('en')
    await choice.selectOption('pl')
    await expect(apply).toBeDisabled()
    await expect(
      page.getByText('Organization language takes priority.', { exact: false }),
    ).toBeVisible()
    await expect(profile).toHaveValue('sv')
    const org = page.getByLabel('Sample organization')
    await org.selectOption('b')
    await expect(cookie).toHaveValue('')
    await expect(profile).toHaveValue('')
    await expect(page.getByLabel('Organization language')).toHaveValue('')
    await org.selectOption('a')
    await page.getByLabel('Organization language').selectOption('')
    await expect(result).toContainText('Swedish')
    await page.getByLabel('Signed in').uncheck()
    await expect(result).toContainText('Polish')
    await expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(375)
    const download = page.waitForEvent('download')
    await button('Download plan').click()
    const plan = JSON.parse(readFileSync(await (await download).path(), 'utf8'))
    expect(plan.routeRules[1]).toEqual({
      path: '/app',
      scope: 'section',
      strategy: 'priority',
      sources: ['tenant', 'profile', 'cookie', 'browser'],
      switcher: 'adaptive',
    })
    await button('Back').click()
    await setting.selectOption('')
    await button('Review plan').click()
    await path.fill('/app')
    await expect(choice).toHaveCount(0)
  })
})

test('switches product addresses without writing preferences and flags incompatible source edits', async ({
  page,
}) => {
  await withRouteEditor(page, async () => {
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await page.getByLabel('Starter preset').selectOption('Store')
    await button('Add suggested rules').click()
    await page.getByLabel('Language switcher 1').selectOption('url')
    await page.getByLabel('Language switcher 2').selectOption('profile')
    await page.getByRole('radio', { name: /URL prefix/ }).check()
    await page.getByLabel('Prefix policy').selectOption('as-needed')
    await page.getByLabel('Base path').fill('/store')
    await button('Review plan').click()
    const path = page.getByLabel('Visit path')
    const result = page.getByLabel('Selected language')
    const choice = page.getByLabel('Switch language')
    const apply = button('Simulate switch')
    await path.fill('/products/42')
    await page.getByLabel('Remembered language').selectOption('sv')
    await choice.selectOption('pl')
    await apply.click()
    await expect(result).toContainText('/store/pl/products/42')
    await choice.selectOption('en')
    await apply.click()
    await expect(result).toContainText('/store/products/42')
    await expect(page.getByLabel('Remembered language')).toHaveValue('sv')
    await path.fill('/checkout')
    await expect(apply).toBeDisabled()
    await expect(page.getByText('Sign in to save a profile preference.')).toBeVisible()
    await button('Back').click()
    await page.getByLabel('Strategy 2').selectOption('priority')
    await page.getByLabel('Language switcher 2').selectOption('adaptive')
    await button('Remove source 1').click()
    await button('Review plan').click()
    await expect(page.getByRole('alert')).toContainText('Change the language switcher')
    await page.getByLabel('Language switcher 2').selectOption('device')
    await button('Review plan').click()
    await expect(page.getByLabel('Visit path')).toBeVisible()
  })
})

test('opens existing catalogs on Pages Router without installing a runtime', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-existing-'))
  mkdirSync(join(cwd, 'pages'))
  mkdirSync(join(cwd, 'messages'))
  writeFileSync(join(cwd, 'messages/en.json'), '{"title":"Welcome"}')
  writeFileSync(join(cwd, 'package.json'), '{"name":"old","dependencies":{"next":"^15"}}')
  const before = readdirSync(cwd, { recursive: true })
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    const url = String(data).trim().split(' ').at(-1)!
    await page.goto(url)
    await page.getByRole('button', { name: 'Check existing setup' }).click({ timeout: 4000 })
    await page.getByRole('button', { name: 'Connect messages' }).click()
    await expect(page.getByRole('separator', { name: 'Inspector width' })).toHaveCount(0)
    await page.getByRole('button', { name: 'Command palette' }).click({ timeout: 2500 })
    await expect(
      page.getByRole('option', { name: /Compare languages|Find repeated text/ }),
    ).toHaveCount(0)
    await page.getByRole('combobox', { name: 'Search commands' }).fill('title')
    await page.getByRole('option', { name: /title/ }).click()
    await expect(page.getByRole('region', { name: 'Translation inspector' })).toContainText('title')
    const splitter = page.getByRole('separator', { name: 'Catalog width' })
    await splitter.press('End')
    await expect(splitter).toHaveAttribute('aria-valuenow', '520')
    await expect(page.getByRole('button', { name: 'title', exact: true })).toBeVisible()
    await page.getByRole('button', { name: 'Project health' }).click()
    const health = page.getByRole('dialog', { name: 'Project health' })
    await expect(health.getByText('1 / 1 translated')).toBeVisible()
    await expect(health.getByText('Project sources')).toHaveCount(0)
    await health.getByText('Diagnostic report', { exact: true }).click({ timeout: 2500 })
    const report = await health.getByLabel('Report preview').inputValue()
    expect(JSON.parse(report)).toMatchObject({ mode: 'catalog', status: 'not run', catalogKeys: 1 })
    expect(report).not.toContain('Welcome')
    await health.getByRole('button', { name: 'Close project health' }).click()
    expect(readdirSync(cwd, { recursive: true })).toEqual(before)
    await page.getByRole('button', { name: 'Add key' }).click()
    const dialog = page.getByRole('dialog')
    await dialog.getByLabel('Key').fill('cart.title')
    await dialog.getByLabel('English translation').fill('Basket')
    await dialog.getByRole('button', { name: 'Create', exact: true }).click()
    await expect(dialog).toBeHidden()
    expect(JSON.parse(readFileSync(join(cwd, 'messages/en.json'), 'utf8'))).toEqual({
      title: 'Welcome',
      cart: { title: 'Basket' },
    })
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('excludes scanned text before setup and restores it after another scan', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-exclude-'))
  writeFileSync(join(cwd, 'package.json'), '{"name":"sample"}')
  writeFileSync(join(cwd, 'card.tsx'), '<input placeholder="Brand name"/>')
  mkdirSync(join(cwd, 'archive'))
  writeFileSync(join(cwd, 'archive/old.tsx'), '<p>Old name</p>')
  writeFileSync(join(cwd, '.i18n-studioignore'), 'archive/\n')
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1)!)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Scan project text').click()
    await expect(button('Old name')).toHaveCount(0)
    await expect(page.getByText(/Ignored directories: 1/)).toBeVisible()
    await button('Brand name').click()
    await button('Exclude from translation').click({ timeout: 4000 })
    await expect(button('Brand name')).toHaveCount(0)
    await page.reload()
    await button('Scan project text').click()
    await expect(page.getByText(/Reused analysis for 1 file/)).toBeVisible()
    await button('Show excluded (1)').click()
    await button('Restore Brand name').click()
    await expect(button('Brand name')).toBeVisible()
    rmSync(join(cwd, '.i18n-studioignore'))
    await button('Scan project text').click()
    await expect(button('Old name')).toBeVisible()
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('offers opt-in live inspection, shows the launch command and preserves undo', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-live-'))
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'demo',
      packageManager: 'yarn@4.9.4',
      dependencies: { next: '^16', 'next-intl': '^4' },
      devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' },
    }),
  )
  for (const path of ['(public)/about', 'projects/[id]', 'docs/[...slug]', '@dialog/ignored']) {
    mkdirSync(join(cwd, 'app', path), { recursive: true })
    writeFileSync(join(cwd, 'app', path, 'page.tsx'), 'export default function Page(){return null}')
  }
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1)!)
    await click('Continue')
    await click('Review plan')
    const toggle = page.getByRole('checkbox', { name: 'Set up live preview' })
    await expect(toggle).not.toBeChecked()
    await toggle.check({ timeout: 3000 })
    const views = page.getByRole('region', { name: 'Studio views' })
    await expect(views.getByText('/about', { exact: true }).first()).toBeVisible()
    await expect(views).not.toContainText('ignored')
    await views.getByRole('button', { name: 'Clear selection' }).click()
    await expect(page.getByRole('button', { name: 'Apply changes' })).toBeDisabled()
    await views.getByRole('button', { name: 'Select ready pages' }).click()
    await expect(views.getByLabel('Include /about')).toBeChecked()
    await views.getByLabel('Example id for /projects/[id]').fill('a'.repeat(16384))
    await expect(views.getByRole('alert')).toContainText('Select fewer views')
    await views.getByLabel('Example id for /projects/[id]').fill('../bad')
    await expect(page.getByRole('button', { name: 'Apply changes' })).toBeDisabled()
    await views.getByLabel('Example id for /projects/[id]').fill('42')
    await views.getByLabel('Example slug for /docs/[...slug]').fill('guide/start')
    await expect(views).toContainText('http://localhost:3000/projects/42')
    await views.getByLabel('Include /about').uncheck()
    await expect(page.getByText('i18n-studio.config.ts', { exact: true })).toBeVisible()
    await click('Apply changes')
    const command = page.getByText(
      'yarn dev-i18n-studio dev -- next dev --hostname localhost --port 3000',
      { exact: true },
    )
    await expect(command).toBeVisible()
    const config = JSON.parse(
      readFileSync(join(cwd, 'i18n-studio.config.ts'), 'utf8').slice('export default '.length),
    )
    expect(config.views).toEqual([
      { name: 'Docs / Guide / Start', path: '/docs/guide/start' },
      { name: 'Projects / 42', path: '/projects/42' },
    ])
    await page.reload()
    await expect(command).toBeVisible()
    await click('Undo changes')
    await expect(command).toHaveCount(0)
    expect(readdirSync(cwd)).not.toContain('i18n-studio.config.ts')
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('links repeated plain labels from the wizard after keeping setup', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-repeat-'))
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  writeFileSync(
    join(cwd, 'app/page.tsx'),
    'export default function Page(){return <><button>Send</button><button>Send</button><label>Send</label></>}',
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ name: 'demo', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  const hook = join(cwd, 'interrupt.cjs')
  // Terminate the real CLI after the first rename of a redo, before catalog writes.
  writeFileSync(
    hook,
    `
    const fs = require('node:fs')
    const rename = fs.renameSync
    fs.renameSync = (from, to) => {
      rename(from, to)
      if (fs.existsSync('interrupt-now') && to === require('node:path').resolve('app/page.tsx')) process.exit(71)
    }
    require('node:module').syncBuiltinESMExports()
  `,
  )
  const start = () =>
    spawn(
      process.execPath,
      ['--require', hook, resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
      { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
    )
  let child = start()
  let exit = once(child, 'exit')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1)!)
    for (const name of [
      'Continue',
      'Review plan',
      'Apply changes',
      'Keep changes',
      'Forget undo history',
      'Scan project text',
    ])
      await click(name)
    await page.getByText('Review repeated text', { exact: true }).click()
    await page.getByRole('button', { name: /Send.*3 occurrences/ }).click()
    await click('Select Button (2)')
    await page.getByLabel('Shared key').fill('actions.send')
    await click('Review 2 occurrences')
    await click('Apply 2 replacements')
    await expect(page.getByText('Linked 2 occurrences to actions.send.')).toBeVisible()
    expect(readFileSync(join(cwd, 'app/page.tsx'), 'utf8')).toContain(
      "<button>{t('actions.send')}</button><button>{t('actions.send')}</button><label>Send</label>",
    )
    await click('File history')
    const dialog = page.getByRole('dialog', { name: 'File history' })
    await dialog.getByLabel('Applied change').selectOption({ index: 1 })
    await click('Undo batch')
    await expect(dialog.getByText('Batch undone.')).toBeVisible()
    const source = join(cwd, 'app/page.tsx')
    const before = readFileSync(source, 'utf8')
    expect(before).not.toContain('actions.send')
    writeFileSync(join(cwd, 'interrupt-now'), '')
    await click('Redo batch')
    expect((await exit)[0]).toBe(71)
    expect(readFileSync(source, 'utf8')).toContain('actions.send')
    rmSync(join(cwd, 'interrupt-now'))
    child = start()
    exit = once(child, 'exit')
    const [reopened] = await once(child.stdout, 'data')
    await page.goto(String(reopened).trim().split(' ').at(-1)!)
    await click('File history · Recovery needed')
    await expect(dialog.locator('.file-diff ins')).toContainText('actions.send')
    await click('Keep current files')
    const discard = dialog.getByRole('dialog', { name: 'Discard recovery copy' })
    await expect(discard).toBeVisible({ timeout: 2000 })
    expect(await discard.evaluate((el) => el.matches(':modal'))).toBe(true)
    await page.keyboard.press('Escape')
    await expect(discard).toBeHidden()
    await click('Restore original files')
    await expect(dialog.getByText('Original files restored.')).toBeVisible()
    await page.keyboard.press('Escape')
    await expect(page.getByRole('button', { name: 'File history', exact: true })).toBeVisible()
    expect(readFileSync(source, 'utf8')).toBe(before)
    expect(readdirSync(join(cwd, '.i18n-studio/batches'))).toEqual([])
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('reviews ports and a Yarn shortcut, protects custom commands and detects port conflicts', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-ports-'))
  const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  writeFileSync(join(cwd, 'app/page.tsx'), 'export default function Page(){return null}')
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  const pkg = join(cwd, 'package.json')
  const original = JSON.stringify({
    name: 'demo',
    packageManager: 'yarn@4.9.4',
    dependencies: { next: '^16', 'next-intl': '^4' },
    devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' },
  })
  writeFileSync(pkg, original)
  const child = spawn(process.execPath, [cli, 'init', '--no-open'], {
    cwd,
    env: { ...process.env, HOME: cwd, USERPROFILE: cwd },
  })
  const exit = once(child, 'exit')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const review = async () => {
    await click('Continue')
    await click('Review plan')
    await page.getByLabel('Set up live preview').check()
  }
  try {
    const [data] = await once(child.stdout, 'data')
    const url = String(data).trim().split(' ').at(-1)!
    await page.goto(url)
    await review()
    const app = page.getByLabel('Next.js port')
    const studio = page.getByLabel('Studio port')
    const script = page.getByLabel('Add dev:i18n to package.json')
    await expect(app).toHaveValue('3000')
    await expect(studio).toHaveValue('4400')
    await expect(script).not.toBeChecked()
    await app.fill('4400')
    await expect(page.getByRole('button', { name: 'Apply changes' })).toBeDisabled()
    await app.fill('3011')
    await click('Check ports')
    await expect(page.getByText(/Next.js port 3011 is in use/)).toBeVisible()
    await app.fill('3210')
    await studio.fill('4510')
    await script.check()
    await expect(
      page.getByText('dev-i18n-studio dev -- next dev --hostname localhost --port 3210', {
        exact: true,
      }),
    ).toBeVisible()
    await expect(page.getByRole('region', { name: 'Studio views' })).toContainText(
      'http://localhost:3210/',
    )
    await click('Apply changes')
    await expect(page.getByText('yarn dev:i18n', { exact: true })).toBeVisible()
    await page.reload()
    await expect(page.getByRole('link', { name: 'Open live preview' })).toHaveAttribute(
      'href',
      'http://localhost:4510',
    )
    await click('Undo changes')
    await expect(page.getByText('Changes undone.')).toBeVisible()
    expect(readFileSync(pkg, 'utf8')).toBe(original)
    writeFileSync(
      pkg,
      JSON.stringify({ ...JSON.parse(original), scripts: { 'dev:i18n': 'private command' } }),
    )
    await page.reload()
    await review()
    await expect(script).toBeDisabled()
    await expect(page.locator('body')).not.toContainText('private command')
    await app.fill('3211')
    await click('Apply changes')
    await expect(
      page.getByText('yarn dev-i18n-studio dev -- next dev --hostname localhost --port 3211', {
        exact: true,
      }),
    ).toBeVisible()
    expect(JSON.parse(readFileSync(pkg, 'utf8')).scripts['dev:i18n']).toBe('private command')
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('reports the occupied preview port before spawning Next.js', async () => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-port-check-'))
  try {
    for (const [appPort, studioPort, expected] of [
      [3011, 4502, 'Next.js port 3011'],
      [3102, 4411, 'Studio port 4411'],
    ] as const) {
      const config = {
        appOrigin: 'http://localhost:' + appPort,
        studioPort,
        messages: 'messages',
        languages: { en: 'English' },
        views: [{ name: 'Home', path: '/' }],
        groups: {},
      }
      mkdirSync(join(cwd, 'messages'), { recursive: true })
      writeFileSync(join(cwd, 'i18n-studio.config.ts'), 'export default ' + JSON.stringify(config))
      const child = spawn(
        process.execPath,
        [
          resolve('packages/cli/bin/dev-i18n-studio.mjs'),
          'dev',
          '--',
          'next',
          'dev',
          '--hostname',
          'localhost',
          '--port',
          String(appPort),
        ],
        { cwd, env: { ...process.env, PATH: cwd }, timeout: 5000 },
      )
      let error = ''
      child.stderr.on('data', (data) => {
        error += data
      })
      const [code] = await once(child, 'exit')
      expect(code).toBe(1)
      expect(error).toContain(expected + ' is in use')
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('launches a reviewed preview, retries startup errors and stops both servers on undo', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-launch-'))
  const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  writeFileSync(join(cwd, 'app/page.tsx'), 'export default function Page(){return null}')
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'demo',
      dependencies: { next: '^16', 'next-intl': '^4' },
      devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' },
    }),
  )
  const child = spawn(process.execPath, [cli, 'init', '--no-open'], {
    cwd,
    env: { ...process.env, HOME: cwd, USERPROFILE: cwd },
  })
  const exit = once(child, 'exit')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  try {
    const [data] = await once(child.stdout, 'data')
    const url = String(data).trim().split(' ').at(-1)!
    await page.goto(url)
    await click('Continue')
    await click('Review plan')
    await page.getByLabel('Set up live preview').check()
    await page.getByLabel('Next.js port').fill('3267')
    await page.getByLabel('Studio port').fill('4567')
    await click('Apply changes')
    await expect(page.getByRole('button', { name: 'Launch Studio' })).toBeVisible()
    await click('Launch Studio')
    await expect(page.getByRole('alert')).toContainText('Install project dependencies')
    const bin = join(cwd, 'node_modules/next/dist/bin')
    mkdirSync(bin, { recursive: true })
    const next = join(bin, 'next')
    writeFileSync(next, 'process.exit(1)')
    await click('Launch Studio')
    await expect(page.getByRole('alert')).toContainText('typescript')
    for (const name of [
      'typescript',
      '@types/react',
      '@types/node',
      'dev-i18n-studio',
      'next-intl',
      'react',
      'react-dom',
    ]) {
      const dir = join(cwd, 'node_modules', name)
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, 'package.json'), JSON.stringify({ name }))
    }
    await click('Launch Studio')
    await expect(page.getByRole('alert')).toContainText('terminal')
    const occupied = createServer()
    occupied.listen(3267, 'localhost')
    await once(occupied, 'listening')
    try {
      await click('Launch Studio')
      await expect(page.getByRole('alert')).toContainText('Next.js port 3267 is in use')
    } finally {
      occupied.close()
    }
    writeFileSync(
      next,
      `process.on('SIGTERM',()=>{});require('node:http').createServer((req,res)=>res.writeHead(500).end()).listen(+process.argv.at(-1),'localhost')`,
    )
    await click('Launch Studio')
    await expect(page.getByRole('alert')).toContainText('HTTP 500')
    writeFileSync(
      next,
      `const http=require('node:http')
      http.createServer((req,res)=>res.end(process.env.I18N_STUDIO_ORIGIN)).listen(+process.argv.at(-1),'localhost')`,
    )
    await click('Launch Studio')
    await expect(page).toHaveURL('http://localhost:4567/')
    await expect(page.getByText('Home', { exact: true }).first()).toBeVisible()
    expect(await (await fetch('http://localhost:3267')).text()).toBe('http://localhost:4567')
    await page.goto(url)
    await click('Launch Studio')
    await expect(page).toHaveURL('http://localhost:4567/')
    await page.goto(url)
    await click('Undo changes')
    await expect(page.getByText('Changes undone.')).toBeVisible()
    for (const port of [3267, 4567])
      await expect
        .poll(() =>
          fetch('http://localhost:' + port).then(
            () => true,
            () => false,
          ),
        )
        .toBe(false)
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('cancels a project scan and pages through all results on retry', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-page-scan-'))
  writeFileSync(join(cwd, 'package.json'), '{"name":"sample"}')
  for (let n = 0; n < 40; n++)
    writeFileSync(
      join(cwd, n + '.tsx'),
      '<>' +
        Array.from({ length: 30 }, (_, i) => '<button>Label ' + i + '</button>').join('') +
        '</>',
    )
  writeFileSync(join(cwd, 'z.tsx'), '<div>Final match</div>')
  const cli = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(cli, 'exit')
  try {
    const [data] = await once(cli.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1)!)
    const button = (name: string) => page.getByRole('button', { name, exact: true })
    await button('Scan project text').click()
    await expect(button('Cancel scan')).toBeVisible()
    await button('Cancel scan').click()
    await expect(page.getByText('Scan canceled.')).toBeVisible()
    await expect(button('Label 0')).toHaveCount(0)
    await button('Scan project text').click()
    await expect(page.getByText(/1201 candidates in 41 scanned files/)).toBeVisible()
    await button('Next results').click()
    await expect(button('Label 12')).toBeVisible()
    await page.getByLabel('Filter by text, file or category').fill('Final match')
    await expect(button('Final match')).toBeVisible()
    await page.getByText('Review repeated text', { exact: true }).click()
    await button('Next phrases').click()
    await page.getByRole('button', { name: /Label 12 40 occurrences/ }).click()
    await button('Next occurrences').click()
    await expect(page.getByText('2 / 4', { exact: true })).toBeVisible()
  } finally {
    cli.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('guides manual Yarn workspace installation without resetting the review', async ({ page }) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-member-'))
  const cwd = join(root, 'apps/store')
  mkdirSync(join(cwd, 'app'), { recursive: true })
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ workspaces: ['apps/*'], packageManager: 'yarn@4.18.0' }),
  )
  writeFileSync(join(root, 'yarn.lock'), '')
  const pkg = join(cwd, 'package.json')
  writeFileSync(pkg, JSON.stringify({ dependencies: { next: '16' } }))
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  writeFileSync(
    join(cwd, 'app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}){return <html><body>{children}</body></html>}',
  )
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: root, USERPROFILE: root } },
  )
  const exit = once(child, 'exit')
  const button = (name: string) => page.getByRole('button', { name, exact: true })
  try {
    const [output] = await once(child.stdout, 'data')
    await page.goto(String(output).trim().split(' ').at(-1)!)
    await button('Continue').click()
    await page.getByLabel('Additional languages').fill('sv')
    await button('Review plan').click()
    await expect(page.getByText('Manual installation required')).toBeVisible()
    await expect(button('Install dependencies')).toHaveCount(0)
    await page.context().grantPermissions(['clipboard-write', 'clipboard-read'])
    await button('Copy command').click()
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('yarn add next-intl@^4')
    await page.getByText("Why can't Studio install this automatically?").click()
    await expect(
      page.getByText(/Studio only installs dependencies automatically in standalone apps/),
    ).toBeVisible()
    await expect(page.getByText(/Yarn 4 requires a stable/)).toHaveCount(0)
    writeFileSync(pkg, JSON.stringify({ dependencies: { next: '16', 'next-intl': '^4' } }))
    await button('Check dependencies again').click()
    await expect(button('Apply changes')).toBeEnabled()
    await expect(page.getByText('shared/i18n/sv.json', { exact: true })).toBeVisible()
  } finally {
    child.kill()
    await exit
    rmSync(root, { recursive: true, force: true })
  }
})

test('offers new files only with persistent guidance for a manual merge', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-guided-'))
  mkdirSync(join(cwd, 'app'))
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({ dependencies: { next: '16', 'next-intl': '^4' } }),
  )
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  const config = join(cwd, 'next.config.ts')
  const layout = join(cwd, 'app/layout.tsx')
  writeFileSync(config, 'export default wrap({})')
  writeFileSync(layout, 'export default function Layout(){return null}')
  const args = [
    resolve('packages/cli/bin/dev-i18n-studio.mjs'),
    'skills',
    'init',
    '--target',
    'copilot',
  ]
  const options = { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } }
  const { revision } = JSON.parse(execFileSync(process.execPath, args, options).toString())
  execFileSync(process.execPath, [...args, '--apply', revision], options)
  const skill = join(cwd, '.github/skills/i18n-studio-audit/SKILL.md')
  const original = readFileSync(skill, 'utf8')
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  const click = (name: string) =>
    page.getByRole('button', { name, exact: true }).click({ timeout: 4000 })
  try {
    const [output] = await once(child.stdout, 'data')
    await page.goto(String(output).trim().split(' ').at(-1)!)
    await click('Continue')
    await click('Review plan')
    await expect(page.getByText('Manual integration needed')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Apply changes' })).toHaveCount(0)
    const copilot = page.getByRole('checkbox', { name: /GitHub Copilot/ })
    await expect(copilot).not.toBeChecked()
    await copilot.check()
    await expect(page.getByText('Selected skills already installed.')).toBeVisible()
    await page.getByRole('checkbox', { name: /Codex/ }).check()
    await expect(page.getByText(/This selection changes existing agent files/)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create new files only' })).toBeDisabled()
    await click('Skip agent integration')
    await click('Create new files only')
    await page.reload()
    await expect(page.getByText('Finish the integration')).toBeVisible()
    await page.setViewportSize({ width: 390, height: 844 })
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true)
    expect(readFileSync(config, 'utf8')).toBe('export default wrap({})')
    expect(readFileSync(layout, 'utf8')).toBe('export default function Layout(){return null}')
    writeFileSync(
      config,
      "import createNextIntlPlugin from 'next-intl/plugin'\nconst withNextIntl=createNextIntlPlugin('./shared/i18n/request.ts')\nexport default withNextIntl(wrap({}))",
    )
    writeFileSync(
      layout,
      "import {NextIntlClientProvider} from 'next-intl'\nexport default function Layout({children}){return <html><body><NextIntlClientProvider>{children}</NextIntlClientProvider></body></html>}",
    )
    await click('Run checks again')
    await expect(page.getByText('Plugin and provider detected.')).toBeVisible()
    await click('Undo changes')
    await expect(page.getByText('Changes undone.')).toBeVisible()
    expect(readFileSync(skill, 'utf8')).toBe(original)
    expect(readdirSync(cwd)).not.toContain('shared')
    expect(readFileSync(config, 'utf8')).toContain('withNextIntl')
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('reviews React and Vite setup from a mixed project and undoes it', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'react-wizard-'))
  mkdirSync(join(cwd, 'src'))
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'vite-shop',
      type: 'module',
      dependencies: { next: '16', react: '19', 'react-dom': '19', 'use-intl': '^4' },
      devDependencies: { vite: '8', 'dev-i18n-studio': '1.7.0' },
    }),
  )
  symlinkSync(resolve('apps/playground-react/node_modules'), join(cwd, 'node_modules'), 'junction')
  writeFileSync(
    join(cwd, 'index.html'),
    '<div id="root"></div><script type="module" src="/src/main.tsx"></script>',
  )
  const source =
    "import {createRoot} from 'react-dom/client'\nconst App=()=> <h1>Shop</h1>\ncreateRoot(document.getElementById('root')!).render(<App />)"
  writeFileSync(join(cwd, 'src/main.tsx'), source)
  writeFileSync(
    join(cwd, 'src/App.tsx'),
    "import {Routes,Route} from 'react-router'; export const App=()=> <Routes><Route path='/shop/:id'/></Routes>",
  )
  writeFileSync(
    join(cwd, 'vite.config.ts'),
    "import {defineConfig} from 'vite'\nexport default defineConfig({plugins:[]})",
  )
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd },
  )
  const exit = once(child, 'exit')
  try {
    const output = String((await once(child.stdout, 'data'))[0])
    const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (!url) throw Error(output)
    await page.goto(url)
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled()
    await page.getByLabel('Application framework').selectOption('react')
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await click('Continue')
    await page.getByLabel('Additional languages').fill('pl')
    await click('Review plan')
    await page.getByPlaceholder('Example value').fill('42')
    await click('Add manual view')
    await page.getByLabel('View name', { exact: true }).fill('Cart')
    await page.getByLabel('View path', { exact: true }).fill('/cart?empty=true')
    writeFileSync(join(cwd, 'src/main.tsx'), source + '\nconst broken = (')
    await click('Preview files')
    await expect(page.getByText(/Check src\/main.tsx/)).toBeVisible()
    writeFileSync(join(cwd, 'src/main.tsx'), source)
    await click('Preview files')
    await expect(page.getByText('vite.config.ts', { exact: true })).toBeVisible()
    expect(readFileSync(join(cwd, 'src/main.tsx'), 'utf8')).toBe(source)
    await click('Apply changes')
    await expect(page.getByText('use-intl 4 declared in package.json.')).toBeVisible()
    expect(readFileSync(join(cwd, 'i18n-studio.config.ts'), 'utf8')).toContain('/shop/42')
    expect(readFileSync(join(cwd, 'i18n-studio.config.ts'), 'utf8')).toContain('/cart?empty=true')
    execFileSync(process.execPath, [join(cwd, 'node_modules/vite/bin/vite.js'), 'build'], { cwd })
    for (const asset of readdirSync(join(cwd, 'dist/assets')).filter((name) =>
      name.endsWith('.js'),
    )) {
      expect(readFileSync(join(cwd, 'dist/assets', asset), 'utf8')).not.toContain(
        'I18N_STUDIO_ORIGIN',
      )
    }
    await page.reload()
    await click('Undo changes')
    await expect(page.getByText('Changes undone.')).toBeVisible()
    expect(readFileSync(join(cwd, 'src/main.tsx'), 'utf8')).toBe(source)
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('edits only a confirmed file for a detected i18next pair', async ({ page }) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-i18next-'))
  const manifest = JSON.stringify({
    name: 'shop',
    dependencies: { react: '19', 'react-dom': '19', i18next: '25', 'react-i18next': '15' },
    devDependencies: { vite: '8' },
  })
  writeFileSync(join(cwd, 'package.json'), manifest)
  mkdirSync(join(cwd, 'public/locales/en'), { recursive: true })
  writeFileSync(join(cwd, 'public/locales/en/cart.json'), '{"title":"Cart"}')
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd },
  )
  const exit = once(child, 'exit')
  try {
    const output = String((await once(child.stdout, 'data'))[0])
    const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (!url) throw Error(output)
    await page.goto(url)
    await expect(page.getByText(/Detected react-i18next with i18next/)).toBeVisible()
    await expect(page.getByText(/Setup adds a use-intl provider/)).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Continue', exact: true })).toBeDisabled()
    expect(readFileSync(join(cwd, 'package.json'), 'utf8')).toBe(manifest)
    await page.getByRole('button', { name: 'Check existing setup' }).click()
    await expect(page.getByRole('heading', { name: 'i18next resources' })).toBeVisible()
    await expect(
      page.getByRole('row').filter({ hasText: 'public/locales/en/cart.json' }),
    ).toContainText('cart')
    await expect(page.getByRole('button', { name: /^Connect / })).toHaveCount(0)
    expect(readdirSync(cwd).sort()).toEqual(['package.json', 'public'])
    mkdirSync(join(cwd, 'locales/en'), { recursive: true })
    writeFileSync(join(cwd, 'locales/en/cart.json'), '{"title":"Basket"}')
    const refresh = page.getByRole('button', { name: 'Check existing setup' })
    await refresh.click()
    const confirm = page.getByRole('button', { name: 'Confirm preview' })
    await expect(confirm).toBeDisabled()
    await page.setViewportSize({ width: 360, height: 800 })
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await checkAccessibility(page, 'i18next resource mapping')
    await page.getByRole('radio', { name: 'Use locales/en/cart.json' }).check()
    await confirm.click()
    await expect(page.getByText('Preview confirmed for 1 file.')).toBeVisible()
    await page.getByRole('button', { name: 'Edit locales/en/cart.json' }).click()
    const field = page.getByRole('textbox', { name: 'Translation for title' })
    await expect(field).toHaveValue('Basket')
    await field.fill('Shopping bag')
    await expect(refresh).toBeDisabled()
    await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth)).toBe(360)
    await page.getByRole('button', { name: 'Save translations' }).click()
    await expect(page.getByRole('button', { name: 'Undo save' })).toBeVisible()
    expect(readFileSync(join(cwd, 'locales/en/cart.json'), 'utf8')).toBe('{"title":"Shopping bag"}')
    expect(readFileSync(join(cwd, 'public/locales/en/cart.json'), 'utf8')).toBe('{"title":"Cart"}')
    await checkAccessibility(page, 'Native resource editor')
    await page.getByRole('button', { name: 'Undo save' }).click()
    await expect(field).toHaveValue('Basket')
    await refresh.click()
    await expect(confirm).toBeDisabled()
    expect(readFileSync(join(cwd, 'locales/en/cart.json'), 'utf8')).toBe('{"title":"Basket"}')
    writeFileSync(
      join(cwd, 'locales/en/cart.json'),
      JSON.stringify(
        Object.fromEntries(Array.from({ length: 101 }, (_, index) => ['item' + index, 'Text'])),
      ),
    )
    await page.getByRole('radio', { name: 'Use locales/en/cart.json' }).check()
    await confirm.click()
    await page.getByRole('button', { name: 'Edit locales/en/cart.json' }).click()
    await expect(page.getByRole('button', { name: 'Show more translations' })).toBeVisible()
    await page.getByRole('button', { name: 'Show more translations' }).click()
    await expect(page.getByRole('textbox', { name: 'Translation for item100' })).toHaveValue('Text')
    writeFileSync(
      join(cwd, 'App.tsx'),
      `import { useTranslation } from 'react-i18next'
function App(){const {t}=useTranslation('cart'); return <h1>{t('title')}{t(dynamic)}</h1>}`,
    )
    await page.getByRole('button', { name: 'Scan project text' }).click()
    const usage = page.getByRole('region', { name: 'i18next references' })
    await expect(usage).toContainText('cart')
    await expect(usage).toContainText('title')
    await expect(usage).toContainText('App.tsx:2')
    await expect(usage).toContainText('Dynamic key')
    await checkAccessibility(page, 'i18next references')
  } finally {
    child.kill()
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})

async function checkGeneratedPreview(page: Page, cwd: string, existing: boolean) {
  const studio = httpServer((_, response) =>
    response
      .writeHead(200, { 'Content-Type': 'text/html' })
      .end('<!doctype html><title>Preview host</title>'),
  )
  studio.listen(0, '127.0.0.1')
  await once(studio, 'listening')
  const address = studio.address()
  if (!address || typeof address === 'string') throw Error('Missing test host')
  const origin = 'http://127.0.0.1:' + address.port
  const server = spawn(
    process.execPath,
    [
      '--input-type=module',
      '-e',
      `
 import {createServer} from 'vite'
 const vite=await createServer({logLevel:'silent',server:{host:'127.0.0.1',port:0}})
 await vite.listen()
 process.stdout.write(String(vite.httpServer.address().port))
 `,
    ],
    { cwd, env: { ...process.env, I18N_STUDIO_ORIGIN: origin } },
  )
  const exit = once(server, 'exit')
  const host = await page.context().newPage()
  try {
    const port = Number(
      String(
        await Promise.race([
          once(server.stdout, 'data').then(([data]) => data),
          exit.then(() => {
            throw Error('Vite stopped')
          }),
        ]),
      ),
    )
    expect(port).toBeGreaterThan(0)
    const url = 'http://127.0.0.1:' + port
    await host.goto(origin)
    await host.setContent('<iframe src="' + url + '"></iframe>')
    const heading = host.frameLocator('iframe').locator('h1')
    await expect(heading).toHaveText(existing ? 'Sklep' : 'Shop')
    await expect(heading).toHaveAttribute(
      'data-i18n-key',
      existing ? 'shop.title' : 'translation.title',
    )
    await expect(async () => {
      await host
        .locator('iframe')
        .evaluate(
          (frame, { target, mode }) =>
            (frame as HTMLIFrameElement).contentWindow?.postMessage(
              { type: 'i18n:preview', mode },
              target,
            ),
          { target: url, mode: existing ? 'en' : 'pl' },
        )
      await expect(heading).toHaveText(existing ? 'Shop' : 'Sklep', { timeout: 500 })
    }).toPass({ timeout: 5000 })
  } finally {
    studio.close()
    await host.close()
    server.kill()
    await exit
  }
}

for (const existing of [false, true])
  test(
    'reviews native i18next setup ' + (existing ? 'with an existing provider' : 'for a fresh app'),
    async ({ page }) => {
      const cwd = mkdtempSync(join(tmpdir(), 'native-wizard-'))
      mkdirSync(join(cwd, 'src/copy'), { recursive: true })
      const deps = { react: '19', 'react-dom': '19' }
      function manifest(ready: boolean) {
        writeFileSync(
          join(cwd, 'package.json'),
          JSON.stringify({
            name: 'shop',
            type: 'module',
            dependencies: { ...deps, ...(ready ? { 'react-i18next': '^16', i18next: '^25' } : {}) },
            devDependencies: { vite: '8', 'dev-i18n-studio': '1.8.0' },
          }),
        )
      }
      manifest(existing)
      symlinkSync(
        resolve('apps/playground-i18next/node_modules'),
        join(cwd, 'node_modules'),
        'junction',
      )
      writeFileSync(
        join(cwd, 'index.html'),
        '<div id="root"></div><script type="module" src="/src/main.tsx"></script>',
      )
      const source =
        (existing ? "import './i18n'\n" : '') +
        "import {createRoot} from 'react-dom/client'\nconst App=()=> <h1>Shop</h1>\ncreateRoot(document.getElementById('root')!).render(<App />)"
      writeFileSync(join(cwd, 'src/main.tsx'), source)
      writeFileSync(
        join(cwd, 'vite.config.ts'),
        "import {defineConfig} from 'vite';export default defineConfig({plugins:[]})",
      )
      if (existing) {
        writeFileSync(
          join(cwd, 'src/i18n.ts'),
          `import i from 'i18next'
 import {initReactI18next} from 'react-i18next'
 import en from './copy/en.json'
 import pl from './copy/pl.json'
 i.use(initReactI18next).init({defaultNS:'shop',lng:'pl',resources:{en:{shop:en},pl:{shop:pl}}})`,
        )
        for (const locale of ['en', 'pl'])
          writeFileSync(join(cwd, 'src/copy/' + locale + '.json'), '{"title":"Shop"}')
      }
      const child = spawn(
        process.execPath,
        [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
        { cwd },
      )
      const exit = once(child, 'exit')
      try {
        const output = String((await once(child.stdout, 'data'))[0])
        const url = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
        if (!url) throw Error(output)
        await page.goto(url)
        const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
        if (!existing) {
          await page.getByLabel('Translation runtime').selectOption('react-i18next')
          await expect(page.getByText('npm install i18next@^25 react-i18next@^16')).toBeVisible()
          manifest(true)
          await click('Check dependencies again')
        }
        await expect(page.getByText(/Detected react-i18next with i18next/)).toBeVisible()
        await click('Continue')
        if (existing)
          await expect(page.getByText('src/copy/pl.json', { exact: true })).toBeVisible()
        else await page.getByLabel('Additional languages').fill('pl')
        await click('Review plan')
        await click('Add manual view')
        await page.getByLabel('View name', { exact: true }).fill('Shop')
        await page.getByLabel('View path', { exact: true }).fill('/shop')
        await click('Preview files')
        await expect(
          page.getByText('src/shared/i18n/StudioPreview.tsx', { exact: true }),
        ).toBeVisible()
        await click('Apply changes')
        await expect(
          page.getByText('i18next 25 and react-i18next 16 declared in package.json.'),
        ).toBeVisible()
        execFileSync(process.execPath, [join(cwd, 'node_modules/vite/bin/vite.js'), 'build'], {
          cwd,
        })
        for (const asset of readdirSync(join(cwd, 'dist/assets')).filter((name) =>
          name.endsWith('.js'),
        ))
          expect(readFileSync(join(cwd, 'dist/assets', asset), 'utf8')).not.toContain(
            'i18n:language',
          )
        const appFile = join(cwd, 'src/App.tsx')
        writeFileSync(
          appFile,
          `import {useTranslation} from 'react-i18next'
export function App(){const {t}=useTranslation();return <h1>{t('title')}</h1>}`,
        )
        const main = join(cwd, 'src/main.tsx')
        const before = readFileSync(main, 'utf8')
        writeFileSync(
          main,
          before.replace('const App=()=> <h1>Shop</h1>', "import {App} from './App'"),
        )
        for (const [code, title] of [
          ['en', 'Shop'],
          ['pl', 'Sklep'],
        ] as const)
          writeFileSync(
            join(cwd, existing ? 'src/copy' : 'src/shared/i18n', code + '.json'),
            JSON.stringify({ title }),
          )
        await checkGeneratedPreview(page, cwd, existing)
        writeFileSync(main, before)
        if (!existing)
          for (const locale of ['en', 'pl'])
            writeFileSync(join(cwd, 'src/shared/i18n', locale + '.json'), '{}\n')
        await page.reload()
        await click('Undo changes')
        await expect(page.getByText('Changes undone.')).toBeVisible()
        expect(readFileSync(join(cwd, 'src/main.tsx'), 'utf8')).toBe(source)
      } finally {
        child.kill()
        await exit
        rmSync(cwd, { recursive: true, force: true })
      }
    },
  )
