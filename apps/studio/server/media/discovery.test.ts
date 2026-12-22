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
