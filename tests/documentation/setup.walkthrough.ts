import { languageWalkthrough } from './languageWalkthrough'
import { test, expect } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import { withWizard } from './wizardServer'
import { mkdirSync, cpSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'

test('install the archive and launch the lamp shop through setup', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-docs-'))
  const archive = resolve('dist/dev-i18n-studio-1.7.0.tgz')
  const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1', YARN_ENABLE_SCRIPTS: '0' }
  const yarn = (...args: string[]) => execFileSync('yarn', args, { cwd, env, stdio: 'inherit' })
  try {
    cpSync(resolve('tests/cli/shop'), cwd, { recursive: true })
    writeFileSync(resolve(cwd, '.yarnrc.yml'), 'nodeLinker: node-modules\n')
    yarn('add', '-D', 'dev-i18n-studio@file:' + archive)
    await withWizard(
      page,
      cwd,
      'node_modules/dev-i18n-studio/bin/dev-i18n-studio.mjs',
      async () => {
        const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
        const capture = async (name: string, selector: string) => {
          await page.mouse.move(0, 0)
          await page.evaluate(async () => {
            if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
            await document.fonts.ready
          })
          await expect(page.locator(selector)).toHaveScreenshot(['setup', name + '.png'])
        }
        await expect(page.getByRole('heading', { name: 'lamp-shop' })).toBeVisible()
        await capture('project', 'form')
        const scan = await page.context().newPage()
        await scan.goto(page.url())
        await scan.getByRole('button', { name: 'Scan project text' }).click()
        const filter = scan.getByLabel('Filter by text, file or category')
        await filter.fill('Add to cart')
        await filter.blur()
        await expect(scan.getByRole('button', { name: 'Add to cart', exact: true })).toHaveCount(3)
        await scan.mouse.move(0, 0)
        await expect(scan.locator('.project-scan')).toHaveScreenshot(['setup', 'scan.png'])
        await scan.close()
        await click('Continue')
        await page.getByLabel('Source language').fill('en')
        await page.getByLabel('Additional languages').fill('pl')
        await capture('languages', 'form')
        await click('Review plan')
        await capture('dependency', '.file-preview > .dependency-review')
        yarn('add', 'next-intl@4.17.2')
        await click('Check dependencies again')
        await expect(page.getByText('Keep next-intl 4.17.2')).toBeVisible()
        await click('Back')
        await page.getByText('Route rules', { exact: true }).click()
        await page.getByLabel('Starter preset').selectOption('Store')
        await capture('presets', '.starter-rules')
        await click('Add suggested rules')
        await page.getByLabel('Language switcher 2').selectOption('adaptive')
        await click('Review plan')
        await page.getByLabel('Visit path').fill('/checkout')
        await page.getByLabel('Switch language').selectOption('pl')
        await click('Simulate switch')
        await expect(page.getByLabel('Remembered language')).toHaveValue('pl')
        await capture('switcher', '.simulator')
        await page.reload()
        await click('Continue')
        await page.getByLabel('Additional languages').fill('pl')
        await page.getByRole('radio', { name: /URL prefix/ }).check()
        await page.getByLabel('Base path').fill('/store')
        await page.getByLabel('Site domain').fill('shop.example')
        await capture('addresses', 'section.url-settings')
        await click('Review plan')
        await page.getByLabel('Preview language').selectOption('pl')
        await page.getByLabel('Test request path').fill('/store/pl/products/lamp?color=blue')
        await capture('proxy', '.proxy-preview')
        await capture('prefixes', '.route-list')
        await page.locator('.route-list summary').filter({ hasText: '/products/lamp' }).click()
        await capture('navigation', '.page-publishing')
        await page.reload()
        await click('Continue')
        await page.getByLabel('Additional languages').fill('pl')
        await click('Review plan')
        await page.getByLabel('Set up live preview').check()
        await page.getByLabel('Next.js port').fill('3014')
        await page.getByLabel('Studio port').fill('4414')
        await page.getByLabel('Add dev:i18n to package.json').check()
        await expect(page.getByText('http://localhost:3014/cart', { exact: true })).toBeVisible()
        await capture('views', '.view-selection')
        await page.locator('details summary').filter({ hasText: 'en.json' }).click()
        await capture('review', '.file-preview:has(> details)')
        await click('Apply changes')
        await expect(page.getByRole('button', { name: 'Keep changes' })).toBeVisible()
        await capture('checks', '.integration-checks')
        await click('Keep changes')
        await click('Forget undo history')
        await expect(page.getByText('Already configured')).toBeVisible()
        await capture('launch', '.live-launch')
        await click('Scan project text')
        await page.getByText('Review repeated text', { exact: true }).click()
        await page.getByRole('button', { name: /Add to cart.*3 occurrences/ }).click()
        await click('Select Button (2)')
        await page.getByLabel('Shared key').fill('actions.add')
        await page.getByLabel('Translation (pl)').fill('Dodaj do koszyka')
        await expect(page.getByRole('checkbox', { checked: true })).toHaveCount(2)
        await capture('repeated', '.repeat-copy')
        await click('Review 2 occurrences')
        await expect(page.getByRole('button', { name: 'Apply 2 replacements' })).toBeEnabled()
        await page.reload()
        await click('Launch Studio')
        await page.waitForURL('http://localhost:4414/', { timeout: 60000 })
        const frame = page.frameLocator('iframe[title="Application preview"]')
        await expect(frame.getByRole('heading', { name: 'Lighting' })).toBeVisible({
          timeout: 30000,
        })
        await expect(page.getByText('Connected', { exact: true })).toBeVisible()
        await capture('connected', 'body')
      },
    )
    await languageWalkthrough(page, cwd)
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('connect existing messages in a Pages Router project', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-pages-'))
  try {
    mkdirSync(resolve(cwd, 'pages'))
    mkdirSync(resolve(cwd, 'messages'))
    writeFileSync(resolve(cwd, 'messages/en.json'), '{"title":"Lighting"}')
    writeFileSync(resolve(cwd, 'messages/pl.json'), '{"title":"Oświetlenie"}')
    writeFileSync(resolve(cwd, 'package.json'), '{"name":"old-shop","dependencies":{"next":"^15"}}')
    await withWizard(page, cwd, resolve('packages/cli/bin/dev-i18n-studio.mjs'), async () => {
      await page.getByRole('button', { name: 'Check existing setup' }).click()
      const connect = page.getByRole('button', { name: 'Connect messages' })
      await expect(connect).toBeVisible()
      await page.mouse.move(0, 0)
      await expect(page.locator('.existing-setup')).toHaveScreenshot(['setup', 'existing.png'])
      await connect.click()
      await expect(page.getByRole('button', { name: 'title', exact: true })).toBeVisible()
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('workspace, profile adapters and manual merge guidance', async ({ page }) => {
  const repo = mkdtempSync(resolve(tmpdir(), 'studio-handbook-'))
  const cwd = resolve(repo, 'apps/store')
  const put = (name: string, text: string) => {
    const file = resolve(repo, name)
    mkdirSync(resolve(file, '..'), { recursive: true })
    writeFileSync(file, text)
  }
  try {
    put('package.json', JSON.stringify({ private: true, workspaces: ['apps/*', 'packages/*'] }))
    put('packages/ui/package.json', '{"name":"@shop/ui"}')
    put('packages/ui/src/Nav.tsx', 'export function Nav(){return <a href="/">Store home</a>}')
    put(
      'apps/store/package.json',
      JSON.stringify({ name: 'store', dependencies: { next: '16', 'next-intl': '^4' } }),
    )
    put('apps/store/tsconfig.json', '{}')
    put('apps/store/next.config.ts', 'export default wrap({})')
    put('apps/store/app/layout.tsx', 'export default function Layout(){return null}')
    put(
      'apps/store/server/session.ts',
      'export async function getUserLocale():Promise<string|null>{return null}\nexport async function saveUserLocale(locale:string):Promise<boolean>{return false}',
    )
    await withWizard(page, cwd, resolve('packages/cli/bin/dev-i18n-studio.mjs'), async () => {
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
      const shot = async (name: string, selector: string) => {
        await page.mouse.move(0, 0)
        await page.evaluate(async () => {
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
          await document.fonts.ready
        })
        await expect(page.locator(selector)).toHaveScreenshot(name.split('/'))
      }
      await click('Shared packages')
      await page.getByRole('checkbox', { name: /@shop\/ui/ }).check()
      await shot('integrations/workspaces.png', '[role="dialog"],dialog[open]')
      await click('Save packages')
      await expect(page.getByText(/Shared packages saved/)).toBeVisible()
      await click('Close settings')
      await click('Scan project text')
      await expect(page.getByText(/@workspace.*Nav.tsx/).first()).toBeVisible()
      await shot('integrations/source.png', '.project-scan')
      await click('Continue')
      await page.getByRole('radio', { name: /User profile/ }).check()
      await page
        .getByLabel('Profile language function')
        .selectOption({ label: 'getUserLocale · server/session.ts' })
      await page
        .getByLabel('Save profile language')
        .selectOption({ label: 'saveUserLocale · server/session.ts' })
      await shot('integrations/profiles.png', '.profile-lookup')
      await page.reload()
      await click('Continue')
      await click('Review plan')
      await expect(page.getByText('Manual integration needed')).toBeVisible()
      await shot('troubleshooting/merge.png', '.file-preview')
      await click('Create new files only')
      await page.reload()
      await expect(page.getByText('Finish the integration')).toBeVisible()
      await shot('troubleshooting/finish.png', 'form')
    })
  } finally {
    rmSync(repo, { recursive: true, force: true })
  }
})
test('previous setup review after restarting the wizard', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-recovery-'))
  const cli = resolve('packages/cli/bin/dev-i18n-studio.mjs')
  try {
    mkdirSync(resolve(cwd, 'app'))
    writeFileSync(
      resolve(cwd, 'package.json'),
      JSON.stringify({ name: 'store', dependencies: { next: '^16', 'next-intl': '^4' } }),
    )
    writeFileSync(resolve(cwd, 'tsconfig.json'), '{}')
    writeFileSync(
      resolve(cwd, 'app/layout.tsx'),
      'export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}',
    )
    const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
    await withWizard(page, cwd, cli, async () => {
      await click('Continue')
      await page.getByLabel('Additional languages').fill('pl')
      await click('Review plan')
      await click('Apply changes')
      await expect(page.getByRole('button', { name: 'Undo changes' })).toBeVisible()
    })
    await withWizard(page, cwd, cli, async () => {
      await expect(page.getByRole('heading', { name: 'Previous setup found' })).toBeVisible()
      await expect(page.getByText('shared/i18n/pl.json', { exact: true })).toBeVisible()
      await page.mouse.move(0, 0)
      await expect(page.locator('form')).toHaveScreenshot(['troubleshooting', 'previous.png'])
      await click('Undo changes')
      await expect(page.getByRole('button', { name: 'Continue' })).toBeVisible()
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

test('review React and Vite routes and integration files', async ({ page }) => {
  const cwd = mkdtempSync(resolve(tmpdir(), 'studio-react-docs-'))
  try {
    mkdirSync(resolve(cwd, 'src'))
    writeFileSync(
      resolve(cwd, 'package.json'),
      JSON.stringify({
        name: 'coffee-shop',
        type: 'module',
        dependencies: { react: '19', 'react-dom': '19', 'use-intl': '^4', 'react-router': '^7' },
        devDependencies: { vite: '8', typescript: '^6', 'dev-i18n-studio': '1.7.0' },
      }),
    )
    writeFileSync(
      resolve(cwd, 'index.html'),
      '<div id="root"></div><script type="module" src="/src/main.tsx"></script>',
    )
    writeFileSync(
      resolve(cwd, 'src/main.tsx'),
      "import {createRoot} from 'react-dom/client'\nimport {App} from './App'\ncreateRoot(document.getElementById('root')!).render(<App />)",
    )
    writeFileSync(
      resolve(cwd, 'src/App.tsx'),
      "import {BrowserRouter,Routes,Route} from 'react-router'\nexport const App=()=> <BrowserRouter><Routes><Route path='/shop' element={<h1>Coffee</h1>}/><Route path='/shop/:id' element={<h1>Product</h1>}/></Routes></BrowserRouter>",
    )
    writeFileSync(
      resolve(cwd, 'vite.config.ts'),
      "import {defineConfig} from 'vite'\nexport default defineConfig({plugins:[]})",
    )
    await withWizard(page, cwd, resolve('packages/cli/bin/dev-i18n-studio.mjs'), async () => {
      const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
      await click('Continue')
      await page.getByLabel('Additional languages').fill('pl')
      await click('Review plan')
      await page.getByPlaceholder('Example value').fill('42')
      await click('Add manual view')
      await page.getByLabel('View name', { exact: true }).fill('Empty cart')
      await page.getByLabel('View path', { exact: true }).fill('/cart?empty=true')
      await page.getByLabel('View path', { exact: true }).blur()
      await page.mouse.move(0, 0)
      const review = page.locator('.file-preview').filter({ hasText: 'React + Vite' })
      await expect(review).toHaveScreenshot(['integrations', 'react-views.png'])
      await click('Preview files')
      await expect(page.getByText('vite.config.ts', { exact: true })).toBeVisible()
      await expect(review).toHaveScreenshot(['integrations', 'react-files.png'])
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})
