import { test, expect } from '@playwright/test'
import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

test('plans a multilingual application without loading configuration or writing to the project', async ({
  page,
}) => {
  const cwd = mkdtempSync(join(tmpdir(), 'studio-wizard-'))
  const cli = resolve('packages/cli/bin/i18n-studio.mjs')
  writeFileSync(join(cwd, 'tsconfig.json'), '{}')
  const manifest = JSON.stringify({
    name: 'north-shop',
    packageManager: 'yarn@4.18.0',
    dependencies: { next: '^16.2.0', react: '^19.0.0' },
  })
  mkdirSync(join(cwd, 'src/app'), { recursive: true })
  writeFileSync(join(cwd, 'package.json'), manifest)
  writeFileSync(join(cwd, 'next.config.ts'), 'throw new Error("Do not execute the project")')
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
    await expect(page.getByText('App Router', { exact: true })).toBeVisible()
    await expect(page.getByText('Yarn', { exact: true })).toBeVisible()
    await expect(page.getByText('src/app', { exact: true })).toBeVisible()
    expect((await page.request.post(url + '/api/catalog')).status()).toBe(404)
    await page.setViewportSize({ width: 375, height: 740 })
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page.getByRole('heading', { name: 'Choose your languages' })).toBeFocused()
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
    await page.getByLabel('Browser languages').fill('sv-SE, en')
    await expect(result).toContainText('Swedish (sv)')
    await page.getByLabel('Remembered language').selectOption('en')
    await expect(result).toContainText('English (en)')
    await page.getByLabel('Signed in').check()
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
    await page.getByRole('button', { name: 'Back' }).click()
    await page.getByRole('radio', { name: /Browser preference/ }).check()
    await page.getByRole('button', { name: 'Review plan' }).click()
    await expect(page.getByLabel('URL prefix')).toHaveCount(0)
    await page.getByLabel('Browser languages').fill('en;q=0.1, sv-SE;q=0.8')
    await expect(result).toContainText('Swedish (sv)')
    await expect(result.locator('code')).toHaveText('/projects/13324')
    await expect(page.getByText('yarn add next-intl@^4', { exact: true })).toBeVisible()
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
  } finally {
    if (child.exitCode === null) child.kill('SIGTERM')
    await exit
    rmSync(cwd, { recursive: true, force: true })
  }
})
