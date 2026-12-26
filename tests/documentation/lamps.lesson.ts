import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { mkdirSync, cpSync, mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { withWizard } from './wizardServer'
import { languageWalkthrough } from './languageWalkthrough'
import { record, pause } from './recordLesson'

test('Lamps setup, migration and launch', async ({ page }) => {
  const repo = mkdtempSync(resolve(tmpdir(), 'studio-lessons-'))
  const cwd = resolve(repo, 'apps/store')
  const read = (file: string) => readFileSync(resolve(cwd, file), 'utf8')
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  const nav = '../../packages/ui/src/Nav.tsx'
  try {
    cpSync(resolve('tests/cli/shop'), cwd, { recursive: true })
    writeFileSync(resolve(cwd, '.yarnrc.yml'), 'nodeLinker: node-modules\n')
    const yarn = (...args: string[]) =>
      execFileSync('yarn', args, { cwd, env: { ...process.env, YARN_ENABLE_SCRIPTS: '0' } })
    yarn('add', '-D', 'dev-i18n-studio@file:' + resolve('dist/dev-i18n-studio-1.6.0.tgz'))
    yarn('add', 'next-intl@4.17.2')
    mkdirSync(resolve(repo, 'packages/ui/src'), { recursive: true })
    writeFileSync(
      resolve(repo, 'package.json'),
      JSON.stringify({ private: true, workspaces: ['apps/*', 'packages/*'] }),
    )
    writeFileSync(resolve(repo, 'packages/ui/package.json'), '{"name":"@shop/ui"}')
    writeFileSync(resolve(cwd, nav), 'export function Nav(){return <a href="/">Store home</a>}')
    await withWizard(
      page,
      cwd,
      'node_modules/dev-i18n-studio/bin/dev-i18n-studio.mjs',
      async () => {
        await click('Continue')
        await page.getByLabel('Additional languages').fill('pl')
        await click('Review plan')
        await page.getByLabel('Set up live preview').check()
        await page.getByLabel('Next.js port').fill('3014')
        await page.getByLabel('Studio port').fill('4414')
        await page.getByLabel('Add dev:i18n to package.json').check()
        const file = page.locator('details summary').filter({ hasText: 'en.json' })
        await file.scrollIntoViewIfNeeded()
        await record(page, 'existing-app', async () => {
          await file.click()
          await pause()
          await click('Apply changes')
          await expect(page.getByRole('button', { name: 'Keep changes' })).toBeVisible()
          await pause()
          await pause()
          await click('Keep changes')
          await pause()
          await click('Forget undo history')
          await expect(page.getByText('Already configured')).toBeVisible()
        })
        const replace = async (label: string, key: string, value: string, path: string) => {
          await click(label)
          await page.getByLabel('Translation key').fill(key)
          await page.getByLabel('Translation (pl)').fill(value)
          await pause()
          await click('Review replacement')
          await pause()
          await pause()
          await click('Apply replacement')
          await expect.poll(() => read(path)).toContain(key)
          for (const [code, text] of [
            ['en', label],
            ['pl', value],
          ])
            expect(JSON.parse(read('shared/i18n/' + code + '.json'))).toHaveProperty(key, text)
        }
        await click('Scan project text')
        const filter = page.getByLabel('Filter by text, file or category')
        await filter.fill('Preorder')
        await record(page, 'first-component', () =>
          replace('Preorder', 'actions.preorder', 'Zamów w przedsprzedaży', 'features/catalog.tsx'),
        )
        await page.reload()
        await click('Scan project text')
        await page.getByText('Review repeated text', { exact: true }).click()
        await page.getByRole('button', { name: /Add to cart.*3 occurrences/ }).click()
        const original = read('features/cart.tsx')
        await record(page, 'shared-copy', async () => {
          await click('Select Button (2)')
          await pause()
          await page.getByLabel('Shared key').fill('actions.add')
          await page.getByLabel('Translation (pl)').fill('Dodaj do koszyka')
          await pause()
          await click('Review 2 occurrences')
          await pause()
          await pause()
          await click('Apply 2 replacements')
          await expect(page.getByText('Linked 2 occurrences to actions.add.')).toBeVisible()
        })
        for (const file of ['catalog', 'product'])
          expect(read('features/' + file + '.tsx')).toContain("t('actions.add')")
        expect(read('features/cart.tsx')).toBe(original)
        await page.reload()
        await record(page, 'monorepo', async () => {
          await click('Shared packages')
          await page.getByRole('checkbox', { name: /@shop\/ui/ }).check()
          await pause()
          await click('Save packages')
          await expect(page.getByText(/Shared packages saved/)).toBeVisible()
          await click('Close settings')
          await click('Scan project text')
          await filter.fill('Store home')
          await expect(page.getByText(/@workspace.*Nav.tsx/).first()).toBeVisible()
          await pause()
          await replace('Store home', 'nav.home', 'Strona sklepu', nav)
        })
        await page.reload()
        await click('Launch Studio')
        await page.waitForURL('http://localhost:4414/', { timeout: 60000 })
        await expect(
          page
            .frameLocator('iframe[title="Application preview"]')
            .getByRole('heading', { name: 'Lighting' }),
        ).toBeVisible({ timeout: 30000 })
        await expect(page.getByText('Connected', { exact: true })).toBeVisible()
      },
    )
    await languageWalkthrough(page, cwd, { record: (run) => record(page, 'launch', run), pause })
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
