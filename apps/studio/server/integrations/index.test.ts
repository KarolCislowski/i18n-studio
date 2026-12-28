import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import { selectIntegration } from './index'

const next = {
  frameworks: ['next-app'],
  bundlers: ['turbopack'],
  runtimes: ['next-intl'],
  storage: 'json',
  catalog: 'verified-icu',
} as const

it('scans routes, instruments JSX and reads translator references without changing project files', async ({
  onTestFinished,
}) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-stack-'))
  onTestFinished(() => rmSync(root, { recursive: true, force: true }))
  mkdirSync(join(root, 'app'))
  writeFileSync(join(root, 'app/page.tsx'), 'export default function Page(){return <h1>Home</h1>}')
  const result = selectIntegration(next)
  expect(result.mode).toBe('live')
  if (result.mode !== 'live') throw Error('Expected live preview')
  expect(result.capabilities).toEqual(['catalog', 'views', 'inspection', 'references'])
  const framework = await result.adapters.framework()
  expect((await framework.scanRoutes(root)).files).toEqual(['app/page.tsx'])
  const bundler = await result.adapters.bundler()
  expect(bundler.instrument('<h1>Home</h1>', { root, path: join(root, 'app/page.tsx') })).toContain(
    'data-i18n-static',
  )
  const runtime = await result.adapters.runtime()
  const source =
    "import {useTranslations} from 'next-intl'; function Page(){const t=useTranslations('nav');return <h1>{t('home')}</h1>}"
  expect(runtime.references('app/page.tsx', source)).toContainEqual(
    expect.objectContaining({ key: 'nav.home' }),
  )
  expect(readdirSync(root, { recursive: true }).sort()).toEqual(['app', join('app', 'page.tsx')])
})

it.each(['next-pages', 'next-mixed', 'react'])(
  'offers only validated catalogs for %s',
  (framework) => {
    const result = selectIntegration({ ...next, frameworks: [framework] })
    expect(result).toMatchObject({
      mode: 'catalog',
      reason: 'unsupported-combination',
      capabilities: ['catalog'],
    })
    expect(Object.keys(result.adapters)).toEqual(['storage'])
  },
)

it.each([
  [{ frameworks: [] }, 'missing-framework'],
  [{ frameworks: ['next-app', 'react'] }, 'ambiguous-framework'],
  [{ bundlers: ['vite', 'turbopack'] }, 'ambiguous-bundler'],
  [{ runtimes: ['next-intl', 'react-i18next'] }, 'ambiguous-runtime'],
  [{ storage: 'yaml' }, 'unsupported-storage'],
  [{ catalog: 'unverified' }, 'unverified-catalog'],
] as const)('explains %s without exposing any operations', (change, reason) => {
  expect(selectIntegration({ ...next, ...change })).toEqual({
    mode: 'blocked',
    reason,
    capabilities: [],
    adapters: {},
  })
})

it('selects React instrumentation and use-intl references only for verified Vite projects', async () => {
  const react = { ...next, frameworks: ['react'], bundlers: ['vite'], runtimes: ['use-intl'] }
  const result = selectIntegration(react)
  expect(result.mode).toBe('live')
  if (result.mode !== 'live') throw Error('Expected live preview')
  const source =
    "import { useTranslations as use } from 'use-intl'; function Page(){const t=use('nav');return <h1>{t('home')}</h1>}"
  const path = join(process.cwd(), 'src/Page.tsx')
  const adapter = await result.adapters.bundler()
  expect(adapter.instrument(source, { root: process.cwd(), path })).toContain(
    'data-i18n-key={"nav.home"}',
  )
  expect((await result.adapters.runtime()).references(path, source)).toContainEqual(
    expect.objectContaining({ key: 'nav.home' }),
  )
  expect(selectIntegration({ ...react, runtimes: ['next-intl'] }).mode).toBe('catalog')
  expect(selectIntegration({ ...react, catalog: 'unverified' }).mode).toBe('blocked')
  expect(
    selectIntegration({ ...react, runtimes: ['react-i18next'], catalog: 'unverified' }).mode,
  ).toBe('blocked')
})

it('does not initialize unused or rejected adapters', async () => {
  const storage = vi.fn(async () => ({ open: vi.fn() }))
  const framework = vi.fn()
  const adapters = { storage, framework, bundler: vi.fn(), runtime: vi.fn() }
  expect(selectIntegration({ ...next, frameworks: ['next-app', 'next-app'] }, adapters).mode).toBe(
    'live',
  )
  expect(selectIntegration({ ...next, runtimes: ['next-intl', 'use-intl'] }, adapters).mode).toBe(
    'blocked',
  )
  const result = selectIntegration({ ...next, frameworks: ['next-pages'] }, adapters)
  expect(storage).not.toHaveBeenCalled()
  if (result.mode !== 'catalog') throw Error('Expected catalog mode')
  await result.adapters.storage()
  expect(storage).toHaveBeenCalledOnce()
  expect(framework).not.toHaveBeenCalled()
  expect(adapters.bundler).not.toHaveBeenCalled()
  expect(adapters.runtime).not.toHaveBeenCalled()
})

it.each([
  [{ runtimes: [] }, 'missing-runtime'],
  [{ bundlers: [] }, 'missing-bundler'],
] as const)('explains why only verified catalogs are available for %s', (change, reason) => {
  expect(selectIntegration({ ...next, ...change })).toMatchObject({ mode: 'catalog', reason })
  expect(selectIntegration({ ...next, ...change, catalog: 'unverified' }).mode).toBe('blocked')
})

it('only exposes read operations on verified catalogs', async ({ onTestFinished }) => {
  const root = mkdtempSync(join(tmpdir(), 'studio-catalog-'))
  onTestFinished(() => rmSync(root, { recursive: true, force: true }))
  const file = join(root, 'en.json')
  const content = JSON.stringify({ nav: { home: 'Home' } })
  writeFileSync(file, content)
  const result = selectIntegration({ ...next, frameworks: ['next-pages'] })
  if (result.mode !== 'catalog') throw Error('Expected catalog mode')
  const storage = await result.adapters.storage()
  const catalog = storage.open(root, ['en'])
  expect(catalog.read('en', 'nav.home').value).toBe('Home')
  expect(Object.keys(catalog).sort()).toEqual(['list', 'read'])
  expect(readFileSync(file, 'utf8')).toBe(content)
})
