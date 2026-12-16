import { test, expect, type Page } from '@playwright/test'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const next = resolve('apps/playground-next/node_modules/next/dist/bin/next')

function createShop(cwd: string, live = false) {
  mkdirSync(join(cwd, 'node_modules'))
  if (live) {
    for (const entry of ['package.json', 'dist'])
      cpSync(resolve('packages/cli', entry), join(cwd, 'node_modules/dev-i18n-studio', entry), {
        recursive: true,
      })
  }
  for (const name of ['next', 'next-intl', 'react', 'react-dom', 'typescript', '@types']) {
    const root = ['typescript', '@types'].includes(name) ? '.' : 'apps/playground-next'
    symlinkSync(resolve(root, 'node_modules', name), join(cwd, 'node_modules', name), 'junction')
  }
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'shop',
      ...(live ? { devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' } } : {}),
      dependencies: { next: '^16', 'next-intl': '^4', react: '^19', 'react-dom': '^19' },
    }),
  )
  writeFileSync(
    join(cwd, 'tsconfig.json'),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        moduleResolution: 'bundler',
        module: 'esnext',
        jsx: 'react-jsx',
        target: 'ES2023',
        skipLibCheck: true,
        resolveJsonModule: true,
      },
    }),
  )
  mkdirSync(join(cwd, 'src/app/products/[id]'), { recursive: true })
  mkdirSync(join(cwd, 'src/app/api'))
  writeFileSync(
    join(cwd, 'src/app/api/route.ts'),
    'export function GET(){return new Response("OK")}',
  )
  writeFileSync(
    join(cwd, 'src/app/layout.tsx'),
    'export default function Layout({children}:{children:React.ReactNode}) {return <html><body>{children}</body></html>}',
  )
  if (live) {
    writeFileSync(
      join(cwd, 'next.config.ts'),
      `import type { NextConfig } from 'next'
const nextConfig: NextConfig = { poweredByHeader: false, reactStrictMode: true }
export default nextConfig
`,
    )
    writeFileSync(join(cwd, 'src/app/theme.css'), '.store { --brand: indigo; }')
    writeFileSync(
      join(cwd, 'src/providers.tsx'),
      `'use client'
import {useLocale} from 'next-intl'
export function Providers({children}:{children:React.ReactNode}){
 return <div data-provider={useLocale()}>{children}</div>
}`,
    )
    writeFileSync(
      join(cwd, 'src/app/layout.tsx'),
      `import './theme.css'
import {Providers} from '../providers'
export const metadata={title:'Custom shop title'}
export default function RootLayout({children}:Readonly<{children:React.ReactNode}>){
 return <html lang="en" suppressHydrationWarning><body className="store"><Providers>{children}</Providers></body></html>
}`,
    )
  }
  for (const path of ['page.tsx', 'products/[id]/page.tsx'])
    writeFileSync(
      join(cwd, 'src/app', path),
      'export default function Page(){return <h1>Shop</h1>}',
    )
}

async function upgradeProxy(cwd: string, page: Page) {
  const proxy = join(cwd, 'src/proxy.ts')
  const original = readFileSync(resolve('tests/fixtures/beta0-proxy.txt'), 'utf8')
  writeFileSync(proxy, original)
  await page.reload()
  const click = (name: string) => page.getByRole('button', { name, exact: true }).click()
  for (const undo of [true, false]) {
    await click('Check existing setup')
    await expect(page.getByRole('button', { name: 'Review integration upgrade' })).toBeVisible()
    await click('Review integration upgrade')
    const entry = page.locator('details').filter({ hasText: 'src/proxy.ts' })
    await entry.locator('summary').click()
    await expect(entry.locator('ins')).toContainText('next-action')
    const apply = page.getByRole('button', { name: 'Apply integration upgrade' })
    await expect(apply).toBeDisabled()
    expect(readFileSync(proxy, 'utf8')).toBe(original)
    await page.getByLabel('I reviewed the integration upgrade').check()
    await apply.click()
    await expect(page.getByRole('heading', { name: 'Changes applied' })).toBeVisible()
    expect(readFileSync(proxy, 'utf8')).toContain('next-action')
    if (undo) {
      await page.reload()
      await click('Undo changes')
      await expect(page.getByText('Changes undone.')).toBeVisible()
      expect(readFileSync(proxy, 'utf8')).toBe(original)
    }
  }
  await click('Keep changes')
  await click('Forget undo history')
  await click('Check existing setup')
  await expect(page.getByText('No integration upgrades available.')).toBeVisible()
}

async function migrate(cwd: string, page: Page, prefix: string, live: boolean) {
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
    { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
  )
  const exit = once(child, 'exit')
  try {
    const [data] = await once(child.stdout, 'data')
    await page.goto(String(data).trim().split(' ').at(-1) ?? '')
    await page.getByRole('button', { name: 'Continue' }).click()
    await page.getByLabel('Additional languages').fill('pl')
    await page.getByRole('radio', { name: /URL prefix/ }).check()
    await page.getByLabel('Prefix policy').selectOption(prefix)
    await page.getByLabel('Base path').fill('/store')
    await page.getByLabel('Site domain').fill('shop.example')
    await page.getByRole('button', { name: 'Review plan', exact: true }).click()
    if (live) {
      await page.getByRole('button', { name: 'Review file migration', exact: true }).click()
      await page.getByLabel('I reviewed the file moves').check()
      await page.getByLabel('Set up live preview').check()
      await expect(page.getByRole('button', { name: 'Apply URL migration' })).toHaveCount(0)
      const views = page.getByRole('region', { name: 'Studio views' })
      await views.getByLabel('Example id for /products/[id]').fill('42')
      await expect(views).toContainText(
        prefix === 'always' ? '/store/en/products/42' : '/store/products/42',
      )
    }
    await page.getByRole('button', { name: 'Review file migration', exact: true }).click()
    await page.getByLabel('I reviewed the file moves').check()
    for (const name of ['Apply URL migration', 'Keep changes', 'Forget undo history'])
      await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByText('Already configured')).toBeVisible()
    if (live) await expect(page.getByRole('link', { name: 'Open live preview' })).toBeVisible()
    if (!live && prefix === 'as-needed') await upgradeProxy(cwd, page)
  } finally {
    child.kill()
    await exit
  }
}

// Page-specific integration stays with the application after the migration.
function connectPages(cwd: string) {
  for (const [locale, title] of [
    ['en', 'Shop'],
    ['pl', 'Sklep'],
  ]) {
    writeFileSync(join(cwd, 'src/shared/i18n/' + locale + '.json'), JSON.stringify({ title }))
  }
  for (const product of [false, true]) {
    const path = product ? 'products/[id]/page.tsx' : 'page.tsx'
    writeFileSync(
      join(cwd, 'src/app/[locale]', path),
      `
import {setRequestLocale,getTranslations} from 'next-intl/server'
import {cookies} from 'next/headers'
import {Link,getAlternates} from '${product ? '../../../../' : '../../'}shared/i18n/navigation'
type Props = {params:Promise<{locale:string,id?:string}>}
${product ? "export function generateStaticParams(){return [{id:'42'}]}" : ''}
function href(id?:string){return id?'/products/'+id:'/'}
export async function generateMetadata({params}:Props){
  const {locale,id}=await params
  return {alternates:getAlternates(locale,href(id))}
}
export default async function Page({params}:Props){
  const {locale,id}=await params
  setRequestLocale(locale)
  const t=await getTranslations()
  async function remember(){
    'use server'
    const jar=await cookies()
    jar.set('saved', locale+'-'+(id??'home'))
  }
  return <main><form action={remember}><button>Remember</button></form><h1>{t('title')} {id}</h1>
    <Link href="/products/42">Product</Link>
    <Link href={href(id)} locale={locale==='en'?'pl':'en'}>Switch</Link>
  </main>
}`,
    )
  }
}

async function verifyPreview(cwd: string, page: Page, prefix: string, env: NodeJS.ProcessEnv) {
  const server = spawn(process.execPath, [next, 'dev', '--webpack', '-H', '127.0.0.1', '-p', '0'], {
    cwd,
    env: { ...env, I18N_LOCAL_IPV4: '1', I18N_STUDIO_ORIGIN: 'http://localhost:4400' },
  })
  const exit = once(server, 'exit')
  try {
    let output = ''
    server.stdout.on('data', (chunk) => {
      output += String(chunk)
    })
    await expect.poll(() => output).toMatch(/http:\/\/127\.0\.0\.1:\d+/)
    const origin = output.match(/http:\/\/127\.0\.0\.1:\d+/)?.[0]
    if (!origin) throw Error('Missing development origin ' + output)
    const mixed = prefix === 'mixed'
    if (mixed)
      await page
        .context()
        .addCookies(
          ['session', 'profile', 'NEXT_LOCALE'].map((name) => ({ name, value: 'en', url: origin })),
        )
    const config = JSON.parse(
      readFileSync(join(cwd, 'i18n-studio.config.ts'), 'utf8').slice('export default '.length),
    )
    const views: { path: string; name: string }[] = config.views
    const base = mixed ? '/app' : prefix === 'always' ? '/store/en' : '/store'
    expect(views.map((view) => view.path)).toContain(base)
    const url = origin + base
    const setMode = async (value: string) =>
      page.context().addCookies([{ name: 'i18n-studio-locale', value, url: origin }])
    await setMode('pl')
    const response = await page.goto(url)
    expect(response?.headers()['x-powered-by']).toBeUndefined()
    await expect(page).toHaveTitle('Custom shop title')
    await expect(page.locator('body')).toHaveClass('store')
    await expect(page.locator('[data-provider]')).toHaveAttribute('data-provider', 'pl')
    await expect
      .poll(() =>
        page
          .locator('body')
          .evaluate((body) => getComputedStyle(body).getPropertyValue('--brand').trim()),
      )
      .toBe('indigo')
    await expect(page).toHaveURL(url)
    await expect(page.locator('html')).toHaveAttribute('lang', 'pl')
    await expect(page.locator('h1')).toHaveText(mixed ? 'Koszyk' : 'Sklep')
    await setMode('profile')
    await page.reload()
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    await expect(page.locator('h1')).toHaveText(mixed ? 'Cart' : 'Shop')
    const product = views.find((view) => view.name === 'Products / 42')
    if (!product) throw Error('Missing product view')
    const productUrl = origin + product.path
    await page.goto(productUrl)
    await expect(page).toHaveURL(productUrl)
    await expect(page.locator('h1')).toHaveText(mixed ? 'Shop' : 'Shop 42')
    if (mixed) {
      const cookies = await page.context().cookies(origin)
      for (const name of ['profile', 'NEXT_LOCALE'])
        expect(cookies.find((c) => c.name === name)?.value).toBe('en')
    }
  } finally {
    server.kill()
    await exit
  }
}

async function submitProductAction(page: Page, locale: string) {
  await page.getByRole('button', { name: 'Remember' }).click()
  await expect
    .poll(
      async () => (await page.context().cookies()).find((cookie) => cookie.name === 'saved')?.value,
    )
    .toBe(locale + '-42')
}

async function checkPage(
  page: Page,
  origin: string,
  english: string,
  polish: string,
  locale: string,
  id = '',
) {
  const current = locale === 'pl' ? polish : english
  await expect(page).toHaveURL(origin + current)
  await expect(page.locator('html')).toHaveAttribute('lang', locale)
  await expect(page.locator('h1')).toHaveText((locale === 'pl' ? 'Sklep' : 'Shop') + id)
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    'https://shop.example' + current,
  )
  for (const [lang, path] of Object.entries({ en: english, pl: polish, 'x-default': english })) {
    await expect(page.locator('link[hreflang="' + lang + '"]')).toHaveAttribute(
      'href',
      'https://shop.example' + path,
    )
  }
}

for (const ipv4 of [false, true])
  for (const prefix of ['always', 'as-needed']) {
    test(
      'serves static localized pages and switches language with ' +
        prefix +
        ' prefixes on ' +
        (ipv4 ? 'IPv4' : 'localhost'),
      async ({ page, browser }) => {
        test.setTimeout(120000)
        const cwd = mkdtempSync(join(tmpdir(), 'studio-routing-'))
        try {
          createShop(cwd, ipv4)
          await migrate(cwd, page, prefix, ipv4)
          connectPages(cwd)
          const env = {
            ...process.env,
            NEXT_TELEMETRY_DISABLED: '1',
            I18N_LOCAL_IPV4: ipv4 ? '1' : '0',
          }
          if (ipv4) await verifyPreview(cwd, page, prefix, env)
          await promisify(execFile)(process.execPath, [next, 'build', '--webpack'], {
            cwd,
            env,
            timeout: 85000,
          })
          for (const locale of ['en', 'pl'])
            for (const suffix of ['', '/products/42']) {
              const html = readFileSync(
                join(cwd, '.next/server/app', locale + suffix + '.html'),
                'utf8',
              )
              expect(html).toContain('<html lang="' + locale + '"')
              if (ipv4) {
                expect(html).toContain('data-provider="' + locale + '"')
                expect(html).toContain('Custom shop title')
              }
            }
          const server = spawn(
            process.execPath,
            [next, 'start', '-H', ipv4 ? '127.0.0.1' : 'localhost', '-p', '0'],
            { cwd, env },
          )
          const exit = once(server, 'exit')
          try {
            let output = ''
            server.stdout.on('data', (chunk) => {
              output += String(chunk)
            })
            await expect.poll(() => output).toMatch(/http:\/\/(?:localhost|127\.0\.0\.1):\d+/)
            const origin = output.match(/http:\/\/(?:localhost|127\.0\.0\.1):\d+/)?.[0]
            if (!origin) throw Error('Missing production origin ' + output)
            const en = prefix === 'always' ? '/store/en' : '/store'
            const pl = '/store/pl'
            await expect
              .poll(async () =>
                page.request
                  .get(origin + '/store/api')
                  .then((r) => r.text())
                  .catch(() => ''),
              )
              .toBe('OK')
            const redirect = await page.request.get(
              origin + (prefix === 'always' ? '/store' : '/store/en') + '/products/42?q=a',
              { maxRedirects: 0, headers: { 'accept-language': 'en' } },
            )
            expect(redirect.status()).toBe(prefix === 'always' ? 307 : 308)
            expect(new URL(redirect.headers().location ?? '', origin).href).toBe(
              origin + en + '/products/42?q=a',
            )
            const plain = await browser.newContext({ javaScriptEnabled: false })
            try {
              const form = await plain.newPage()
              await form.goto(origin + en + '/products/42')
              await submitProductAction(form, 'en')
            } finally {
              await plain.close()
            }
            const home = await page.goto(origin + en)
            expect(home?.headers().link ?? '').not.toContain('hreflang=')
            await checkPage(page, origin, en, pl, 'en')
            await page.getByRole('link', { name: 'Switch' }).click()
            await checkPage(page, origin, en, pl, 'pl')
            await page.getByRole('link', { name: 'Product' }).click()
            const product = (locale: string) =>
              checkPage(page, origin, en + '/products/42', pl + '/products/42', locale, ' 42')
            await product('pl')
            for (const locale of ['en', 'pl']) {
              await page.getByText('Switch', { exact: true }).click()
              await product(locale)
              await submitProductAction(page, locale)
              await page.reload()
              await product(locale)
            }
          } finally {
            server.kill()
            await exit
          }
        } finally {
          rmSync(cwd, { recursive: true, force: true })
        }
      },
    )
  }

test('applies mixed rules and persists only explicit choices in production', async ({ page }) => {
  test.setTimeout(120000)
  page.setDefaultTimeout(6000)
  const cwd = mkdtempSync(join(tmpdir(), 'studio-mixed-'))
  try {
    createShop(cwd, true)
    for (const dir of ['app', 'admin']) {
      mkdirSync(join(cwd, 'src/app', dir))
      writeFileSync(
        join(cwd, 'src/app', dir, 'page.tsx'),
        'export default function Page(){return <h1>Shop</h1>}',
      )
    }
    const cli = spawn(
      process.execPath,
      [resolve('packages/cli/bin/dev-i18n-studio.mjs'), 'init', '--no-open'],
      { cwd, env: { ...process.env, HOME: cwd, USERPROFILE: cwd } },
    )
    const closed = once(cli, 'exit')
    try {
      const [data] = await once(cli.stdout, 'data')
      await page.goto(String(data).trim().split(' ').at(-1) ?? '')
      const button = (name: string) => page.getByRole('button', { name, exact: true })
      await page.setViewportSize({ width: 375, height: 812 })
      await button('Scan project text').click()
      await expect(page.getByText('src/app/app/page.tsx:1')).toBeVisible()
      await expect(page.getByText('4 occurrences').filter({ visible: true })).toHaveCount(4)
      await expect(button('Review replacement')).toHaveCount(0)
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(
        true,
      )
      await button('Continue').click()
      await page.getByLabel('Additional languages').fill('pl, sv')
      await page.getByLabel('Feature namespaces').fill('cart, Cart')
      await button('Review plan').click()
      await expect(page.getByRole('alert')).toContainText('unique')
      await page.getByLabel('Feature namespaces').fill('cart, account')
      await page.getByText('Route rules', { exact: true }).click()
      await page.getByLabel('Starter preset').selectOption('SaaS')
      await button('Add suggested rules').click()
      await page.getByLabel('Language switcher 2').selectOption('adaptive')
      await button('Add rule').click()
      await page.getByLabel('Path 3').fill('/products')
      await page.getByLabel('Strategy 3').selectOption('url')
      await page.getByLabel('Language switcher 3').selectOption('url')
      await button('Add rule').click()
      await page.getByLabel('Path 4').fill('/admin')
      await page.getByLabel('Strategy 4').selectOption('fixed')
      await page.getByLabel('Fixed language 4').selectOption('sv')
      await button('Review plan').click()
      await page.getByLabel('Set up live preview').check()
      await page.getByLabel('Example id for /products/[id]').fill('42')
      await expect(button('Review route integration')).toBeVisible()
      await button('Review route integration').click()
      await expect(button('Apply route rules')).toBeDisabled()
      await page.getByLabel('I reviewed the generated route files').check()
      await button('Apply route rules').click()
      await expect(page.getByRole('link', { name: 'Open in Studio' })).toBeVisible()
      await button('Keep changes').click()
      await button('Forget undo history').click()
      await expect(page.getByText('Already configured')).toBeVisible()
      const lost = join(cwd, 'src/features/cart/i18n/sv.json')
      rmSync(lost)
      await page.reload()
      await button('Check existing setup').click()
      await expect(page.getByText('src/features/cart/i18n/sv.json', { exact: true })).toBeVisible()
      await page.getByLabel('New default language').selectOption('pl')
      await button('Review setup updates').click()
      await expect(button('Apply setup updates')).toBeDisabled()
      await page.getByLabel('I reviewed the setup updates').check()
      await button('Apply setup updates').click()
      await expect(button('Keep changes')).toBeVisible()
      expect(readFileSync(lost, 'utf8')).toBe('{}\n')
      expect(readFileSync(join(cwd, 'i18n-studio.config.ts'), 'utf8')).toContain(
        '"/pl/products/42"',
      )
      await button('Keep changes').click()
      await button('Forget undo history').click()
      await page.getByRole('link', { name: 'Open in Studio' }).click()
      await button('Add key').click()
      const dialog = page.getByRole('dialog')
      await dialog.getByLabel('Key').fill('cart.title')
      await dialog.getByLabel('English translation').fill('Cart')
      await dialog.getByLabel('Polish translation').fill('Koszyk')
      await dialog.getByLabel('Swedish translation').fill('Varukorg')
      await dialog.getByRole('button', { name: 'Create', exact: true }).click()
      await expect(dialog).toBeHidden()
      await page.reload()
      await expect(button('cart.title')).toBeVisible()
      expect(JSON.parse(readFileSync(join(cwd, 'src/features/cart/i18n/pl.json'), 'utf8'))).toEqual(
        { title: 'Koszyk' },
      )
      expect(JSON.parse(readFileSync(join(cwd, 'src/shared/i18n/pl.json'), 'utf8'))).toEqual({})
      writeFileSync(
        join(cwd, 'src/app/app/page.tsx'),
        `import { getTranslations } from 'next-intl/server'
export default async function Page(){const t=await getTranslations('cart');return <><h1>Cart</h1><p>Delivery</p></>}`,
      )
      await page.getByRole('link', { name: 'Back to setup' }).click()
      await button('Scan project text').click()
      await page.getByLabel('Filter by text, file or category').fill('Shop')
      await button('Shop').first().click()
      await expect(page.getByText(/The review will include a new translator/)).toBeVisible()
      await page.getByLabel('Filter by text, file or category').fill('')
      await button('Cart').click()
      await button('Reuse cart.title').click()
      await expect(page.getByText("<h1>{t('title')}</h1>")).toBeVisible()
      expect(readFileSync(join(cwd, 'src/app/app/page.tsx'), 'utf8')).toContain('<h1>Cart</h1>')
      await button('Apply replacement').click()
      await expect(button('Cart')).toHaveCount(0)
      await button('Delivery').click()
      await expect(page.getByLabel('Translation key')).toHaveValue('cart.')
      await page.getByLabel('Translation key').fill('cart.delivery')
      await page.getByLabel('Translation (pl)').fill('Dostawa')
      await page.getByLabel('Translation (sv)').fill('Leverans')
      await button('Review replacement').click()
      await button('Apply replacement').click()
      await expect(button('Delivery')).toHaveCount(0)
      expect(readFileSync(join(cwd, 'src/app/app/page.tsx'), 'utf8')).toContain(
        "<p>{t('delivery')}</p>",
      )
    } finally {
      cli.kill()
      await closed
    }
    await promisify(execFile)(
      process.execPath,
      [
        resolve('node_modules/typescript/bin/tsc'),
        '--noEmit',
        '--noUncheckedIndexedAccess',
        '--exactOptionalPropertyTypes',
      ],
      { cwd },
    ).catch(reportBuildError)
    // This fixture owns its session and tenant data. Studio never imports it.
    writeFileSync(
      join(cwd, 'src/shared/i18n/routeContext.ts'),
      `
import {cookies} from 'next/headers'
export async function readRouteContext(){
  const jar=await cookies()
  return {signedIn:jar.has('session'),profile:jar.get('profile')?.value??'',tenantKey:jar.get('org')?.value??'a',tenant:jar.get('forced')?.value??'',custom:{}}
}
export async function writeProfile(locale:string){
  const jar=await cookies()
  if(!jar.has('session'))return false
  jar.set('profile',locale)
  return true
}
`,
    )
    const env = { ...process.env, NEXT_TELEMETRY_DISABLED: '1' }
    page.setDefaultTimeout(30000)
    await verifyPreview(cwd, page, 'mixed', env)
    page.setDefaultTimeout(6000)
    await promisify(execFile)(process.execPath, [next, 'build', '--webpack'], {
      cwd,
      env,
      timeout: 85000,
    }).catch(reportBuildError)
    const server = spawn(process.execPath, [next, 'start', '-H', 'localhost', '-p', '0'], {
      cwd,
      env,
    })
    const exit = once(server, 'exit')
    try {
      let output = ''
      server.stdout.on('data', (data) => {
        output += String(data)
      })
      await expect.poll(() => output).toMatch(/http:\/\/localhost:\d+/)
      const origin = output.match(/http:\/\/localhost:\d+/)?.[0]
      if (!origin) throw Error(output)
      await expect
        .poll(() =>
          page.request
            .get(origin + '/api')
            .then((res) => res.text())
            .catch(() => ''),
        )
        .toBe('OK')
      const lang = (code: string) => expect(page.locator('html')).toHaveAttribute('lang', code)
      const choose = async (code: string) => {
        await page.getByRole('combobox', { name: 'Language', exact: true }).selectOption(code)
        await page.getByRole('button', { name: 'Change language' }).click()
        await lang(code)
      }
      const cookie = (name: string, value: string) =>
        page.context().addCookies([{ url: origin, name, value }])
      const fallback = await page.request.get(origin + '/', {
        headers: { 'accept-language': 'ja' },
      })
      expect(await fallback.text()).toContain('<html lang="pl"')
      await page.goto(origin + '/app')
      await lang('en')
      await choose('pl')
      await page.reload()
      await lang('pl')
      await expect(page.getByRole('heading')).toHaveText('Koszyk')
      await expect(page.getByText('Dostawa')).toBeVisible()
      await cookie('org', 'b')
      await page.reload()
      await lang('en')
      await cookie('org', 'a')
      await cookie('session', 'yes')
      await page.reload()
      await lang('pl')
      await choose('sv')
      await page.reload()
      await lang('sv')
      await cookie('org', 'invalid.key')
      await page.reload()
      await lang('en')
      await expect(page.getByText('Organization unavailable.')).toBeVisible()
      await cookie('org', 'a')
      await cookie('forced', 'en')
      await page.reload()
      await lang('en')
      await expect(page.getByRole('button', { name: 'Change language' })).toBeDisabled()
      await page.context().clearCookies({ name: /^(session|forced)$/ })
      await page.reload()
      await lang('pl')
      await page.goto(origin + '/admin')
      await lang('sv')
      await expect(page.getByRole('button', { name: 'Change language' })).toHaveCount(0)
      await page.goto(origin + '/products/42?q=a')
      await expect(page).toHaveURL(origin + '/en/products/42?q=a')
      await page.getByRole('link', { name: 'pl', exact: true }).click()
      await expect(page).toHaveURL(origin + '/pl/products/42?q=a')
      await lang('pl')
      await page.goto(origin + '/')
      await lang('en')
    } finally {
      server.kill()
      await exit
    }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
})

function reportBuildError(error: unknown): never {
  if (error instanceof Error && 'stdout' in error)
    throw Error(error.message + '\n' + String(error.stdout))
  throw error
}
