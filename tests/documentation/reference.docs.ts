import { test, expect } from '@playwright/test'
import { checkAccessibility } from '../e2e/accessibility'
import { dirname, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync } from 'node:fs'

const groups = {
  integrations: ['react', 'next', 'catalogs', 'profiles', 'workspaces', 'ssh'],
  reference: ['cli', 'config', 'api', 'keyboard', 'privacy', 'license'],
  troubleshooting: ['setup', 'connection', 'translator', 'faq'],
}
for (const [group, slugs] of Object.entries(groups)) {
  test('walks through ' + group + ' on a narrow screen', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.emulateMedia({ colorScheme: 'dark' })
    for (const [index, slug] of slugs.entries()) {
      const path = '/docs/' + group + '/' + slug + '/'
      if (index) await page.locator('main a.next').click()
      else await page.goto(path)
      await expect(page).toHaveURL(new RegExp(path + '$'))
      const main = page.locator('main')
      await expect(main.locator('section').nth(2)).toBeAttached({ timeout: 2000 })
      if (group === 'troubleshooting' || ['keyboard', 'next', 'workspaces'].includes(slug)) {
        await expect(main.locator('figure').first()).toBeVisible()
        await main.getByRole('button', { name: 'Enlarge screenshot' }).first().click()
        await page.keyboard.press('Escape')
      }
      if (group === 'troubleshooting')
        await expect(main.locator('section a[href^="/docs/"]').first()).toBeVisible()
      expect(await page.evaluate(() => document.documentElement.scrollWidth), slug).toBe(360)
    }
    await checkAccessibility(page, group)
  })
}
test('lists all published entry points, commands and distribution notices', async ({ page }) => {
  const pkg = JSON.parse(readFileSync('packages/cli/package.json', 'utf8'))
  await page.goto('/docs/reference/api/')
  const main = page.locator('main')
  for (const entry of Object.keys(pkg.exports))
    await expect(main).toContainText(pkg.name + entry.slice(1), { timeout: 2000 })
  await page.goto('/docs/reference/cli/')
  const table = main.getByRole('table')
  for (const cmd of [
    'init',
    'dev',
    'scan',
    'doctor',
    'check',
    'audit',
    'skills doctor',
    'skills context',
    'dev -- vite --host localhost --port 5173 --strictPort',
    'report --format json',
  ])
    await expect(table).toContainText(cmd)
  await page.goto('/docs/reference/license/')
  for (const prefix of ['dist/', 'dist/server/', 'dist/studio/'])
    await expect(main).toContainText(prefix + 'THIRD-PARTY-NOTICES.md')
})
test('keeps compatibility column headings on one line on small phones', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 780 })
  await page.goto('/docs/reference/api/')
  const headers = page.getByRole('columnheader')
  await expect(headers).toHaveCount(3)
  for (const header of await headers.all()) {
    expect(
      await header.evaluate((node) => {
        const range = document.createRange()
        range.selectNodeContents(node)
        return range.getClientRects().length
      }),
    ).toBe(1)
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(320)
})

test('type checks the linked Next.js examples as one two-language project', async ({ page }) => {
  await page.goto('/docs/integrations/next/')
  const snippets = await page.locator('main pre code').allTextContents()
  const folder = mkdtempSync(resolve(tmpdir(), 'studio-docs-snippets-'))
  try {
    mkdirSync(resolve(folder, 'node_modules'))
    for (const name of ['dev-i18n-studio', 'react', 'next', 'next-intl', '@types'])
      symlinkSync(
        resolve(name === '@types' ? 'node_modules' : 'apps/playground-next/node_modules', name),
        resolve(folder, 'node_modules', name),
        'dir',
      )
    const files = [
      'next.config.ts',
      'src/shared/i18n/request.ts',
      'src/shared/i18n/StudioPreview.tsx',
      'src/app/layout.tsx',
      'src/features/checkout/Heading.tsx',
      'src/features/checkout/Pay.tsx',
    ]
    expect(snippets).toHaveLength(files.length)
    for (const [index, name] of files.entries()) {
      const file = resolve(folder, name)
      mkdirSync(dirname(file), { recursive: true })
      writeFileSync(file, snippets[index]!)
    }
    for (const language of ['en', 'pl'])
      writeFileSync(
        resolve(folder, 'src/shared/i18n/' + language + '.json'),
        JSON.stringify({
          checkout:
            language === 'en' ? { title: 'Cart', pay: 'Pay' } : { title: 'Koszyk', pay: 'Zapłać' },
        }),
      )
    writeFileSync(
      resolve(folder, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          resolveJsonModule: true,
          types: ['node', 'react'],
        },
      }),
    )
    const result = spawnSync(
      process.execPath,
      [resolve('node_modules/typescript/bin/tsc'), '-p', folder],
      { encoding: 'utf8', timeout: 15000 },
    )
    expect(result.status, result.stdout + result.stderr).toBe(0)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})

test('type checks the React guide with the Vite playground dependencies', async ({ page }) => {
  await page.goto('/docs/integrations/react/')
  const [config, provider] = (await page.locator('main pre code').allTextContents()).slice(-2)
  const folder = mkdtempSync(resolve(tmpdir(), 'studio-react-snippets-'))
  try {
    mkdirSync(resolve(folder, 'node_modules'))
    for (const name of ['dev-i18n-studio', 'react', 'vite', 'use-intl', '@types'])
      symlinkSync(
        resolve(name === '@types' ? 'node_modules' : 'apps/playground-react/node_modules', name),
        resolve(folder, 'node_modules', name),
        'dir',
      )
    writeFileSync(resolve(folder, 'vite.config.ts'), config!)
    writeFileSync(resolve(folder, 'Languages.tsx'), provider!)
    writeFileSync(resolve(folder, 'en.json'), '{"shop":{"title":"Coffee"}}')
    writeFileSync(resolve(folder, 'pl.json'), '{"shop":{"title":"Kawa"}}')
    writeFileSync(
      resolve(folder, 'main.tsx'),
      'import { Languages } from \'./Languages\'\nexport const app = <Languages locale="pl">Kawa</Languages>',
    )
    writeFileSync(
      resolve(folder, 'tsconfig.json'),
      JSON.stringify({
        compilerOptions: {
          target: 'ES2022',
          module: 'ESNext',
          moduleResolution: 'Bundler',
          jsx: 'react-jsx',
          strict: true,
          noEmit: true,
          skipLibCheck: true,
          resolveJsonModule: true,
          types: ['vite/client'],
        },
      }),
    )
    const result = spawnSync(
      process.execPath,
      [resolve('node_modules/typescript/bin/tsc'), '-p', folder],
      { encoding: 'utf8', timeout: 15000 },
    )
    expect(result.status, result.stdout + result.stderr).toBe(0)
  } finally {
    rmSync(folder, { recursive: true, force: true })
  }
})
