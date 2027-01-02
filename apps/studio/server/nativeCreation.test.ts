import { fileReviews } from './refactoring/reviews'
import { scanWithCatalog } from './setup/scanWithCatalog'
import { afterEach, expect, it } from 'vitest'
import { createHash } from 'node:crypto'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { createTranslations } from './creation'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture(hook = '') {
  const root = mkdtempSync(join(tmpdir(), 'native-create-'))
  roots.push(root)
  const shop = join(root, 'shop')
  mkdirSync(shop)
  for (const path of [shop, root]) writeFileSync(join(path, 'en.json'), '{}')
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      dependencies: {
        react: '19',
        'react-dom': '19',
        vite: '8',
        i18next: '25',
        'react-i18next': '16',
      },
    }),
  )
  const config = join(root, 'i18n.ts')
  writeFileSync(
    config,
    `import i from 'i18next'
import {initReactI18next} from 'react-i18next'
import en from './shop/en.json'
i.use(initReactI18next).init({defaultNS:'shop',resources:{en:{shop:en}}})`,
  )
  const source =
    (hook ? "import {useTranslation as useCopy} from 'react-i18next';" : '') +
    'export function Card(){' +
    hook +
    'return <button>Back</button>}'
  const path = join(root, 'Card.tsx')
  writeFileSync(path, source)
  const storage = jsonCatalogs(root, ['en'], { shop })
  const reviews = fileReviews(root, join(root, 'state'))
  const send = (extra = {}) =>
    createTranslations(
      storage,
      root,
      Buffer.from('test'),
      {
        operation: 'extract',
        key: 'shop.checkout.back',
        values: { en: 'Back' },
        existing: {},
        location: {
          path: 'Card.tsx',
          line: 1,
          offset: source.indexOf('Back'),
          revision: createHash('sha256').update(source).digest('hex'),
        },
        ...extra,
      },
      {},
      reviews,
      { shop },
    )
  return {
    send,
    reviews,
    root,
    storage,
    shop,
    config,
    read: () => readFileSync(path, 'utf8'),
    catalog: () => readFileSync(join(shop, 'en.json'), 'utf8'),
  }
}
it.each([
  ['', "const { t } = useTranslation('shop')", "t('checkout.back')"],
  ["const {t:label}=useCopy('shop',{keyPrefix:'checkout'});", "useCopy('shop'", "label('back')"],
  ['const [tr]=useCopy();', 'useCopy()', "tr('checkout.back')"],
])('extracts into the mapped native namespace with %s', async (hook, declaration, call) => {
  const { send, read, catalog } = fixture(hook)
  const preview = await send()
  expect(catalog()).toBe('{}')
  expect(read()).toContain('>Back<')
  await send(preview.data)
  expect(read()).toContain(declaration)
  expect(read()).toContain('<button>{' + call + '}</button>')
  expect(read().match(/from 'react-i18next'/g)).toHaveLength(1)
  expect(JSON.parse(catalog())).toEqual({ checkout: { back: 'Back' } })
})
it.each([
  "const {t}=useCopy('other');",
  'const {t}=useCopy(ns);',
  "const {t}=useCopy('shop');const [tr]=useCopy('shop');",
  "const {t}=useCopy('shop',{keyPrefix:'other'});",
])('blocks unsafe native reuse with %s', async (hook) => {
  const { send } = fixture(hook)
  await expect(send()).rejects.toThrow(/useTranslation/)
})
it('rejects unmapped keys, ICU values and a stale namespace mapping', async () => {
  const { send, config, catalog } = fixture()
  await expect(send({ key: 'other.back' })).rejects.toThrow(/namespace/)
  await expect(send({ values: { en: 'Back {count}' } })).rejects.toThrow(/plain text/)
  const preview = await send()
  writeFileSync(config, readFileSync(config, 'utf8').replace('shop:en', 'other:en'))
  await expect(send(preview.data)).rejects.toThrow(/namespace/)
  expect(catalog()).toBe('{}')
})

it('links selected native labels, respects exclusions and rechecks the mapping before applying', async () => {
  const { root, shop, storage, read, config, catalog } = fixture(
    "const {t:label}=useCopy('shop',{keyPrefix:'checkout'});",
  )
  const second = join(root, 'Link.tsx')
  writeFileSync(second, 'export const Link=()=> <div><p>Back</p><p>Back</p><p>Back</p></div>')
  const scan = () =>
    scanWithCatalog(
      root,
      ['en'],
      storage,
      new Map(),
      new AbortController().signal,
      undefined,
      undefined,
      { shop },
    )
  const initial = await scan()
  const links = initial.report.items.filter((item) => item.path === 'Link.tsx')
  expect(links).toHaveLength(3)
  initial.exclude({ id: links[2]!.id, excluded: true })
  const session = await scan()
  const rows = session.report.items.filter((row) => row.text === 'Back')
  expect(rows.find((row) => row.path === 'Card.tsx')?.namespaces).toEqual(['shop.checkout'])
  expect(rows.filter((row) => row.excluded)).toHaveLength(1)
  const ids = rows.filter((row) => !row.excluded).map((row) => row.id)
  const input = { ids, locale: 'en', key: 'shop.checkout.back', values: { en: 'Back' } }
  const first = session.review(input)
  const original = readFileSync(config, 'utf8')
  writeFileSync(config, original.replace('shop:en', 'other:en'))
  expect(() => session.apply({ token: first.token })).toThrow(/namespace|changed/)
  expect(catalog()).toBe('{}')
  writeFileSync(config, original)
  const preview = session.review(input)
  session.apply({ token: preview.token })
  expect(read()).toContain("label('back')")
  const result = readFileSync(second, 'utf8')
  expect(result.match(/useTranslation\('shop'\)/g)).toHaveLength(1)
  expect(result.match(/t\('checkout.back'\)/g)).toHaveLength(2)
  expect(result).toContain('<p>Back</p>')
  const next = await scan()
  const remaining = next.report.items.find((row) => row.text === 'Back')!
  expect(remaining.excluded).toBe(true)
  expect(remaining.matches.en).toContain('shop.checkout.back')
  next.exclude({ id: remaining.id, excluded: false })
  const restored = await scan()
  const reuse = restored.review({
    id: restored.report.items.find((row) => row.text === 'Back')!.id,
    locale: 'en',
    key: input.key,
    reuse: true,
  })
  restored.apply({ token: reuse.token })
  expect(readFileSync(second, 'utf8').match(/t\('checkout.back'\)/g)).toHaveLength(3)
})

it('keeps an excluded sibling through single extraction and undo', async () => {
  const { root, shop, storage, send, read, reviews } = fixture()
  const source = read().replace(
    '<button>Back</button>',
    '<><button>Back</button><small>Skip</small></>',
  )
  writeFileSync(join(root, 'Card.tsx'), source)
  const scan = () =>
    scanWithCatalog(
      root,
      ['en'],
      storage,
      new Map(),
      new AbortController().signal,
      undefined,
      undefined,
      { shop },
    )
  const initial = await scan()
  initial.exclude({
    id: initial.report.items.find((row) => row.text === 'Skip')!.id,
    excluded: true,
  })
  const location = initial.candidate(
    initial.report.items.find((row) => row.text === 'Back')!.id,
  ).location
  const preview = await send({ location })
  await send({ location, ...preview.data })
  expect((await scan()).report.items.find((row) => row.text === 'Skip')?.excluded).toBe(true)
  const [entry] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  await reviews.query({ ...entry, action: 'undo' })
  expect(read()).toBe(source)
  expect((await scan()).report.items.find((row) => row.text === 'Skip')?.excluded).toBe(true)
})
