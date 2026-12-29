import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  existsSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { fileReviews } from '../refactoring/reviews'
import { mediaDiscovery } from './discovery'

let mono: string, root: string, dir: string
let session: ReturnType<typeof mediaDiscovery>
let reviews: ReturnType<typeof fileReviews>
const page = `import Image from 'next/image'
import logo from './logo.svg'
export default function Home(){return <><Image src="/hero.png"/><Hero src={'/hero.png'}/><img src={logo}/><video src="https://cdn.example.org/demo.mp4" poster="/hero.png"/><img src={user.avatar}/></>}`
beforeEach(() => {
  mono = mkdtempSync(join(tmpdir(), 'studio-discovery-'))
  root = join(mono, 'apps/shop')
  dir = join(root, 'messages')
  for (const path of ['apps/shop/messages', 'apps/shop/public', 'packages/ui', 'packages/private'])
    mkdirSync(join(mono, path), { recursive: true })
  writeFileSync(
    join(mono, 'package.json'),
    JSON.stringify({ workspaces: ['apps/*', 'packages/*'] }),
  )
  for (const path of ['apps/shop', 'packages/ui', 'packages/private'])
    writeFileSync(join(mono, path, 'package.json'), JSON.stringify({ name: path.split('/').pop() }))
  writeFileSync(join(root, 'Home.tsx'), page)
  for (const name of ['ui', 'private'])
    writeFileSync(
      join(mono, 'packages', name, 'Logo.tsx'),
      'export const Logo=()=> <img src="/hero.png"/>',
    )
  writeFileSync(join(root, 'public/hero.png'), 'picture')
  writeFileSync(join(root, 'public/unused guide.pdf'), 'document')
  symlinkSync(join(root, 'public/hero.png'), join(root, 'public/link.png'))
  reviews = fileReviews(root, join(mono, 'state'))
  session = mediaDiscovery(root, dir, ['en', 'pl'], { pl: 'en' }, reviews)
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(mono, { recursive: true, force: true })
})
it('groups public media and literal references in the selected workspace scope only', async () => {
  vi.stubGlobal('fetch', vi.fn())
  const first = await session.scan()
  expect(first.items.find((item) => item.source === '/hero.png')?.uses).toHaveLength(3)
  expect(first.items.map((item) => item.source)).toEqual(
    expect.arrayContaining(['/unused%20guide.pdf', 'https://cdn.example.org/demo.mp4']),
  )
  expect(first.items.some((item) => item.source === '/link.png')).toBe(false)
  expect(first.manual.map((item) => item.source)).toContain('./logo.svg')
  expect(first.dynamic).toBe(1)
  writeFileSync(join(root, 'i18n-studio.workspaces.json'), '{"packages":["packages/ui"]}')
  const report = await session.scan()
  const uses = report.items.find((item) => item.source === '/hero.png')?.uses
  expect(uses).toHaveLength(4)
  expect(uses).toContainEqual(
    expect.objectContaining({ path: '@workspace/packages/ui/Logo.tsx', line: 1, component: 'img' }),
  )
  expect(fetch).not.toHaveBeenCalled()
  writeFileSync(join(root, '.i18n-studioignore'), '@workspace/packages/ui\npublic')
  const excluded = await session.scan()
  expect(excluded.items.some((item) => item.source.startsWith('/'))).toBe(false)
})
it('reviews an opt-in installation and only selected occurrences, then replays one batch', async () => {
  const scan = await session.scan()
  const plan = session.review({
    id: scan.id,
    items: [
      { source: '/hero.png', key: 'home.hero', uses: [1] },
      { source: '/unused%20guide.pdf', key: 'guide', uses: [], locale: 'pl' },
    ],
  })
  const folder = join(dir, 'media')
  expect(existsSync(folder)).toBe(false)
  session.apply(plan.token)
  const read = (name: string) => JSON.parse(readFileSync(join(folder, name), 'utf8'))
  expect(read('manifest.json')).toEqual({
    'home.hero': { type: 'image', shared: '/hero.png' },
    guide: { type: 'document', variants: { pl: '/unused%20guide.pdf' } },
  })
  expect(read('fallbacks.json')).toEqual({ pl: 'en' })
  expect(read('selections.json')['home.hero']).toEqual([
    expect.objectContaining({ component: 'Hero', line: 3, path: 'Home.tsx' }),
  ])
  expect(readFileSync(join(root, 'Home.tsx'), 'utf8')).toBe(page)
  const step = async (action: string) => {
    const [entry] = (await reviews.query({ action: 'history' })) as {
      token: string
      revision: string
    }[]
    await reviews.query({ ...entry, action })
  }
  await step('undo')
  expect(existsSync(join(folder, 'manifest.json'))).toBe(false)
  await step('redo')
  expect(read('manifest.json').guide.type).toBe('document')
})
it('rejects forged choices, stale references and changed public files', async () => {
  const { id } = await session.scan()
  const item = { source: '/hero.png', key: 'hero', uses: [0] }
  expect(() => session.review({ id, items: [{ ...item, uses: [88] }] })).toThrow()
  expect(() => session.review({ id, items: [{ ...item, key: '__proto__' }] })).toThrow()
  const first = session.review({ id, items: [item] })
  writeFileSync(join(root, 'Home.tsx'), page + ' ')
  expect(() => session.apply(first.token)).toThrow(/changed/i)
  const scan = await session.scan()
  const second = session.review({ id: scan.id, items: [item] })
  writeFileSync(join(root, 'public/hero.png'), 'new')
  expect(() => session.apply(second.token)).toThrow(/changed/i)
  expect(existsSync(join(dir, 'media'))).toBe(false)
})

it('protects customized metadata and never replaces unrecognized selections', async () => {
  const folder = join(dir, 'media')
  mkdirSync(folder)
  const custom = join(folder, 'client.ts')
  writeFileSync(custom, '// maintained by the app')
  const first = await session.scan()
  expect(() => session.review({ id: first.id, items: [] })).toThrow(/Preserve/)
  writeFileSync(join(folder, 'manifest.json'), '{}')
  writeFileSync(join(folder, 'selections.json'), '{\n  "custom": [\n    "notes"\n  ]\n}\n')
  const second = await session.scan()
  expect(() =>
    session.review({
      id: second.id,
      items: [{ source: '/hero.png', key: 'home.hero', uses: [0] }],
    }),
  ).toThrow(/selections.json/)
  expect(readFileSync(custom, 'utf8')).toBe('// maintained by the app')
})
it('reports invalid manifests clearly and skips resources that cannot pass source validation', async () => {
  writeFileSync(join(root, 'public/bad%20name.png'), 'picture')
  expect((await session.scan()).items.some((item) => item.source.includes('bad%'))).toBe(false)
  mkdirSync(join(dir, 'media'))
  writeFileSync(join(dir, 'media/manifest.json'), '{')
  await expect(session.scan()).rejects.toThrow(/manifest.json/)
})
it('refuses workspace scope changes between selection and apply', async () => {
  const settings = join(root, 'i18n-studio.workspaces.json')
  writeFileSync(settings, '{"packages":["packages/ui"]}')
  const { id } = await session.scan()
  const plan = session.review({ id, items: [{ source: '/hero.png', key: 'hero', uses: [3] }] })
  writeFileSync(settings, '{"packages":[]}')
  expect(() => session.apply(plan.token)).toThrow(/changed/i)
})

it('links only the selected custom and Next Image uses and keeps the remaining selection current', async () => {
  const scan = await session.scan()
  session.apply(
    session.review({
      id: scan.id,
      items: [{ source: '/hero.png', key: 'home.hero', uses: [0, 1] }],
    }).token,
  )
  const migration = session.migration
  const list = await migration.scan({})
  expect(list.rows.map((row) => row.component)).toEqual(['Image', 'Hero'])
  const file = join(root, 'Home.tsx')
  const first = migration.review({ id: list.id, index: 1, key: 'home.hero', mode: 'reuse' })
  expect(readFileSync(file, 'utf8')).toBe(page)
  migration.apply(first.token)
  const result = readFileSync(file, 'utf8')
  expect(result).toContain('<Image src="/hero.png"/>')
  expect(result).toContain('localizedMedia(useLocale())')
  expect(result).toContain('<Hero src={media("home.hero") ?? "/hero.png"}/>')
  const next = await migration.scan({})
  expect(next.rows).toHaveLength(1)
  migration.apply(
    migration.review({ id: next.id, index: 0, key: 'home.hero', mode: 'reuse' }).token,
  )
  expect(readFileSync(file, 'utf8')).toContain('<Image src={')
  expect((await migration.scan({})).rows).toEqual([])
})

it.each([
  ['audio', 'mp3', 'localized'],
  ['video', 'mp4', 'shared'],
])('creates and links %s in an async server component atomically', async (tag, ext, mode) => {
  const file = join(root, 'Home.tsx')
  const source = '/intro.' + ext
  writeFileSync(join(root, 'public', source), 'clip')
  const original = `export default async function Home(){const media=42;return <${tag} controls src="${source}" muted/>}`
  writeFileSync(file, original)
  const scan = await session.scan()
  session.apply(session.review({ id: scan.id, items: [] }).token)
  const m = session.migration
  const list = await m.scan({ source, type: tag })
  const args = { id: list.id, index: 0, key: 'guide.intro', mode, locale: 'pl' }
  const preview = m.review(args)
  writeFileSync(file, original + ' ')
  expect(() => m.apply(preview.token)).toThrow()
  const manifest = () => JSON.parse(readFileSync(join(dir, 'media/manifest.json'), 'utf8'))
  expect(manifest()).toEqual({})
  writeFileSync(file, original)
  m.apply(m.review(args).token)
  expect(manifest()['guide.intro']).toEqual(
    mode === 'shared' ? { type: tag, shared: source } : { type: tag, variants: { pl: source } },
  )
  expect(readFileSync(file, 'utf8')).toContain('const media2 = await getLocalizedMedia()')
  expect(readFileSync(file, 'utf8')).toContain(
    `controls src={media2("guide.intro") ?? "${source}"} muted`,
  )
})

it('rejects ambiguous callbacks, overriding spreads, stale snapshots and incompatible keys', async () => {
  const file = join(root, 'Home.tsx')
  writeFileSync(
    file,
    `'use client'
 export const Card=()=>{return <><img src="/hero.png" {...props}/>{items.map(x=><img src="/hero.png"/>)}<img alt="Card" src="/hero.png"/></>}`,
  )
  const scan = await session.scan()
  session.apply(
    session.review({
      id: scan.id,
      items: [{ source: '/unused%20guide.pdf', key: 'guide', uses: [] }],
    }).token,
  )
  const m = session.migration
  const list = await m.scan({ source: '/hero.png', type: 'image' })
  const args = { id: list.id, index: 2, key: 'card', mode: 'shared' }
  for (const index of [0, 1, 3]) expect(() => m.review({ ...args, index })).toThrow()
  expect(() => m.review({ ...args, key: 'guide', mode: 'reuse' })).toThrow()
  const token = m.review(args).token
  writeFileSync(join(dir, 'media/client.ts'), 'changed')
  expect(() => m.apply(token)).toThrow()
  expect(readFileSync(file, 'utf8')).toContain('alt="Card" src="/hero.png"')
})

it('rejects fallback edits after review and restores an inline arrow component on undo', async () => {
  const file = join(root, 'Home.tsx')
  const original = `'use client'
 export const Card=()=> <img alt="Card" src="/hero.png"/>`
  writeFileSync(file, original)
  const scan = await session.scan()
  session.apply(session.review({ id: scan.id, items: [] }).token)
  const m = session.migration
  const list = await m.scan({ source: '/hero.png', type: 'image' })
  const args = { id: list.id, index: 0, key: 'card', mode: 'shared' }
  const path = join(dir, 'media/fallbacks.json')
  const before = readFileSync(path, 'utf8')
  const preview = m.review(args)
  writeFileSync(path, '{}')
  expect(() => m.apply(preview.token)).toThrow()
  writeFileSync(path, before)
  m.apply(m.review(args).token)
  expect(readFileSync(file, 'utf8')).toContain('return <img alt="Card" src={media("card")')
  const [entry] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  await reviews.query({ ...entry, action: 'undo' })
  expect(readFileSync(file, 'utf8')).toBe(original)
  expect(readFileSync(join(dir, 'media/manifest.json'), 'utf8')).toBe('{}\n')
})

it('does not suggest stale Discovery mappings for a different source or component', async () => {
  const scan = await session.scan()
  session.apply(
    session.review({ id: scan.id, items: [{ source: '/hero.png', key: 'hero', uses: [0, 1] }] })
      .token,
  )
  const m = session.migration
  const path = join(dir, 'media/selections.json')
  const data = JSON.parse(readFileSync(path, 'utf8'))
  data.hero[1].component = 'Other'
  writeFileSync(path, JSON.stringify(data, null, 2) + '\n')
  expect((await m.scan({})).rows.map((row) => row.component)).toEqual(['Image'])
  writeFileSync(
    join(dir, 'media/manifest.json'),
    JSON.stringify({ hero: { type: 'image', shared: '/other.png' } }),
  )
  expect((await m.scan({})).rows).toEqual([])
  expect((await m.scan({ source: '/hero.png', type: 'image' })).rows.map((row) => row.key)).toEqual(
    [undefined, undefined],
  )
})

it('indexes custom props, object paths, imports, styles and enabled workspace styles', async () => {
  writeFileSync(
    join(root, 'Home.tsx'),
    `import logo from './public/hero.png'
 import other from './local.svg'
 const config={cover:'/hero.png',icon:logo}
 export function Home(){return <Card image="/hero.png" background={'/hero.png'} icon={logo}/>}`,
  )
  writeFileSync(
    join(root, 'site.scss'),
    "/*background:url('/hero.png')*/ .a{background-image:url('./public/hero.png')} ",
  )
  writeFileSync(join(mono, 'packages/ui/bg.css'), '.a{background: center url(/hero.png)}')
  writeFileSync(join(root, 'i18n-studio.workspaces.json'), '{"packages":["packages/ui"]}')
  const result = await session.scan()
  const uses = result.items.find((item) => item.source === '/hero.png')!.uses
  expect(uses.map((use) => use.attribute)).toEqual(
    expect.arrayContaining(['image', 'background', 'icon', 'cover', 'background-image']),
  )
  expect(uses.filter((use) => use.path === 'site.scss')).toHaveLength(1)
  expect(uses.some((use) => use.path === '@workspace/packages/ui/bg.css')).toBe(true)
  expect(result.manual.some((use) => use.source === './local.svg')).toBe(true)
})
it('groups variants, replaces selected uses only in one batch and undoes all files', async () => {
  const file = join(root, 'Home.tsx')
  const from = `'use client'
 export const Hero=()=> <><img src="/hero.png" alt="Example"/><Card image="/hero-pl.png"/><img src="/hero.png"/></>`
  writeFileSync(file, from)
  writeFileSync(join(root, 'public/hero-pl.png'), 'other')
  const scan = await session.scan()
  const items = [
    { source: '/hero.png', key: 'home.hero', locale: 'en', uses: [0] },
    { source: '/hero-pl.png', key: 'home.hero', locale: 'pl', uses: [0] },
  ]
  expect(() =>
    session.review({ id: scan.id, items: items.map((item) => ({ ...item, locale: 'en' })) }),
  ).toThrow()
  const plan = session.review({ id: scan.id, items, replace: true })
  expect(plan.paths).toContain('Home.tsx')
  expect(readFileSync(file, 'utf8')).toBe(from)
  writeFileSync(file, from + ' ')
  expect(() => session.apply(plan.token)).toThrow(/changed/i)
  writeFileSync(file, from)
  session.apply(session.review({ id: scan.id, items, replace: true }).token)
  const to = readFileSync(file, 'utf8')
  expect(to).toContain('src={media("home.hero") ?? "/hero.png"} alt="Example"')
  expect(to).toContain('image={media("home.hero") ?? "/hero-pl.png"}')
  expect(to).toContain('<img src="/hero.png"/>')
  expect(to.match(/useLocalizedMedia\(\)/g)).toHaveLength(1)
  expect(
    JSON.parse(readFileSync(join(dir, 'media/manifest.json'), 'utf8'))['home.hero'].variants,
  ).toEqual({ en: '/hero.png', pl: '/hero-pl.png' })
  const [batch] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  await reviews.query({ ...batch, action: 'undo' })
  expect(readFileSync(file, 'utf8')).toBe(from)
  expect(existsSync(join(dir, 'media/manifest.json'))).toBe(false)
})
it('persists reviewed exclusions across scans and restores them explicitly', async () => {
  const scan = await session.scan()
  const plan = session.review({ id: scan.id, items: [], exclude: ['/hero.png'] })
  expect(plan.paths).toContain('messages/media/exclusions.json')
  session.apply(plan.token)
  const next = await session.scan()
  expect(next.excluded).toEqual(['/hero.png'])
  expect(next.items.some((item) => item.source === '/hero.png')).toBe(false)
  expect(() => session.review({ id: next.id, items: [], exclude: ['/forged.png'] })).toThrow()
  session.apply(session.review({ id: next.id, items: [], restore: ['/hero.png'] }).token)
  expect((await session.scan()).items.some((item) => item.source === '/hero.png')).toBe(true)
})

it('rejects stale fallback settings and preserves saved references when editing another asset', async () => {
  const file = join(root, 'Home.tsx')
  writeFileSync(
    file,
    `export function Page(){return <><img src="/hero.png"/><img src="/next.png"/></>}`,
  )
  writeFileSync(join(root, 'public/next.png'), 'next')
  const first = await session.scan()
  session.apply(
    session.review({ id: first.id, items: [{ source: '/hero.png', uses: [0], key: 'hero' }] })
      .token,
  )
  const second = await session.scan()
  const plan = session.review({
    id: second.id,
    items: [{ source: '/next.png', uses: [0], key: 'next' }],
    replace: true,
  })
  const fallback = join(dir, 'media/fallbacks.json')
  const original = readFileSync(fallback, 'utf8')
  writeFileSync(fallback, '{}')
  expect(() => session.apply(plan.token)).toThrow()
  writeFileSync(fallback, original)
  session.apply(plan.token)
  const list = await session.migration.scan({})
  expect(list.rows).toHaveLength(1)
  expect(list.rows[0]?.key).toBe('hero')
})
it('previews only scanned, non-excluded local rasters from the current scan', async () => {
  const source = '/hero.png'
  writeFileSync(join(root, 'public/hero.png'), Buffer.from('89504e470d0a1a0a', 'hex'))
  const scan = await session.scan()
  const request = { action: 'thumbnail', id: scan.id, source }
  expect(await session.handle(request)).toHaveProperty('data')
  expect(await session.handle({ ...request, source: '/link.png' })).toEqual({})
  session.apply(session.review({ id: scan.id, items: [], exclude: [source] }).token)
  const next = await session.scan()
  expect(await session.handle(request)).toEqual({})
  expect(await session.handle({ ...request, id: next.id })).toEqual({})
})

it('offers saved custom image props for later linking and leaves style and config references manual', async () => {
  writeFileSync(
    join(root, 'Home.tsx'),
    `const data={src:'/hero.png'}
 export const Home=()=> <Card image="/hero.png"/>`,
  )
  writeFileSync(join(root, 'main.css'), 'body { background:url(/hero.png) }')
  const scan = await session.scan()
  const uses = scan.items.find((item) => item.source === '/hero.png')!.uses
  session.apply(
    session.review({
      id: scan.id,
      items: [{ source: '/hero.png', key: 'cover', uses: uses.map((_, i) => i) }],
    }).token,
  )
  const list = await session.migration.scan({})
  expect(list.rows.map((row) => row.attribute)).toEqual(['image'])
})

it('stops linking when a reviewed project market changes', async () => {
  const scan = await session.scan()
  session.apply(session.review({ id: scan.id, items: [] }).token)
  const list = await session.migration.scan({ source: '/hero.png', type: 'image' })
  const result = session.migration.review({ id: list.id, index: 0, key: 'card', mode: 'shared' })
  writeFileSync(join(dir, 'media/markets.json'), '[{"id":"se","name":"Sweden"}]')
  expect(() => session.migration.apply(result.token)).toThrow(/changed/i)
})

it('creates client-only React media helpers and links localized variants without Next.js', async () => {
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      dependencies: { react: '19', 'use-intl': '4' },
      devDependencies: { vite: '8' },
    }),
  )
  const file = join(root, 'Home.tsx')
  writeFileSync(file, 'export const Hero=()=> <><img src="/hero.png"/><img src="/hero.png"/></>')
  writeFileSync(join(root, 'public/hero-pl.png'), 'other')
  const scan = await session.scan()
  const items = [
    { source: '/hero.png', key: 'home.hero', locale: 'en', uses: [0, 1] },
    { source: '/hero-pl.png', key: 'home.hero', locale: 'pl', uses: [] },
  ]
  session.apply(session.review({ id: scan.id, items }).token)
  expect(existsSync(join(dir, 'media/server.ts'))).toBe(false)
  expect(readFileSync(join(dir, 'media/client.ts'), 'utf8')).toContain("from 'use-intl'")
  expect(
    JSON.parse(readFileSync(join(dir, 'media/manifest.json'), 'utf8'))['home.hero'].variants,
  ).toEqual({ en: '/hero.png', pl: '/hero-pl.png' })
  const list = await session.migration.scan({})
  session.migration.apply(
    session.migration.review({ id: list.id, index: 0, key: 'home.hero', mode: 'reuse' }).token,
  )
  const updated = readFileSync(file, 'utf8')
  expect(updated).toContain('useLocalizedMedia()')
  expect(updated).not.toContain('next-intl')
  expect(updated).toContain('<img src="/hero.png"/>')
})

it('rejects async React media rewrites and stale runtime choices before writing', async () => {
  const pkg = join(root, 'package.json')
  writeFileSync(pkg, JSON.stringify({ dependencies: { 'use-intl': '4' } }))
  const file = join(root, 'Home.tsx')
  const source = 'export function Hero(){return <img src="/hero.png"/>}'
  writeFileSync(file, source.replace('function', 'async function'))
  const items = [{ source: '/hero.png', key: 'hero', uses: [0] }]
  const scan = await session.scan()
  expect(() => session.review({ id: scan.id, items, replace: true })).toThrow()
  writeFileSync(file, source)
  const next = await session.scan()
  const plan = session.review({ id: next.id, items, replace: true })
  writeFileSync(pkg, JSON.stringify({ dependencies: { 'next-intl': '4' } }))
  expect(() => session.apply(plan.token)).toThrow(/runtime/i)
  expect(existsSync(join(dir, 'media'))).toBe(false)
  expect(readFileSync(file, 'utf8')).toBe(source)
})
