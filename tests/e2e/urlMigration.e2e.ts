import { test, expect, type Page } from '@playwright/test'
import { execFile, spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { promisify } from 'node:util'

const next = resolve('apps/playground-next/node_modules/next/dist/bin/next')

function createShop(cwd: string) {
  mkdirSync(join(cwd, 'node_modules'))
  for (const name of ['next', 'next-intl', 'react', 'react-dom', 'typescript', '@types']) {
    const root = ['typescript', '@types'].includes(name) ? '.' : 'apps/playground-next'
    symlinkSync(resolve(root, 'node_modules', name), join(cwd, 'node_modules', name), 'junction')
  }
  writeFileSync(
    join(cwd, 'package.json'),
    JSON.stringify({
      name: 'shop',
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
  for (const path of ['page.tsx', 'products/[id]/page.tsx'])
    writeFileSync(
      join(cwd, 'src/app', path),
      'export default function Page(){return <h1>Shop</h1>}',
    )
}

async function migrate(cwd: string, page: Page, prefix: string) {
  const child = spawn(
    process.execPath,
    [resolve('packages/cli/bin/i18n-studio.mjs'), 'init', '--no-open'],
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
    for (const name of ['Review plan', 'Review file migration'])
      await page.getByRole('button', { name, exact: true }).click()
    await page.getByLabel('I reviewed the file moves').check()
    for (const name of ['Apply URL migration', 'Keep changes', 'Forget undo history'])
      await page.getByRole('button', { name, exact: true }).click()
    await expect(page.getByText('Already configured')).toBeVisible()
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
  return <main><h1>{t('title')} {id}</h1>
    <Link href="/products/42">Product</Link>
    <Link href={href(id)} locale={locale==='en'?'pl':'en'}>Switch</Link>
  </main>
}`,
    )
  }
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
      async ({ page }) => {
        test.setTimeout(120000)
        const cwd = mkdtempSync(join(tmpdir(), 'studio-routing-'))
        try {
          createShop(cwd)
          await migrate(cwd, page, prefix)
          connectPages(cwd)
          const env = {
            ...process.env,
            NEXT_TELEMETRY_DISABLED: '1',
            I18N_LOCAL_IPV4: ipv4 ? '1' : '0',
          }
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
