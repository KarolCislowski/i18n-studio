import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { it, expect, beforeEach, afterEach } from 'vitest'
import { setupChanges } from './changes'

let root: string
let session: ReturnType<typeof setupChanges>
function put(path: string, text: string) {
  const target = join(root, path)
  mkdirSync(dirname(target), { recursive: true })
  writeFileSync(target, text)
}
beforeEach(() => {
  root = join(mkdtempSync(join(tmpdir(), 'i18next-usage-')), 'apps/shop')
  put('../../package.json', JSON.stringify({ workspaces: ['apps/*', 'packages/*'] }))
  put(
    'package.json',
    JSON.stringify({
      name: 'shop',
      dependencies: {
        react: '19',
        'react-dom': '19',
        vite: '8',
        i18next: '25',
        'react-i18next': '15',
      },
    }),
  )
  put(
    'i18n.ts',
    "import i from 'i18next';i.init({defaultNS:'common',keySeparator:'/',nsSeparator:'|'})",
  )
  session = setupChanges(root, join(root, 'state'))
})
afterEach(() => rmSync(join(root, '../..'), { recursive: true, force: true }))

it('resolves imported symbols, scoped aliases, tuple bindings and key prefixes', async () => {
  put(
    'App.tsx',
    `import {useTranslation as useText,Trans as Message} from 'react-i18next'
throw Error('Never run')
function Cart(){
 const {t: translate}=useText('cart',{keyPrefix:'summary'})
 const label=translate
 label('total',{count:n})
 const [t]=useText(['profile','shop'])
 t('name')
 t('shop|title')
 t('send',{ns:'actions'})
 function inner(t){t('unrelated')}
 return <Message i18nKey="hello">Hello there</Message>
}`,
  )
  const report = await session.scan()
  expect(report.i18next).toMatchObject([
    {
      path: 'App.tsx',
      line: 6,
      column: 2,
      component: 'Cart',
      namespace: 'cart',
      key: 'summary/total',
    },
    { namespace: 'profile', key: 'name' },
    { namespace: 'shop', key: 'title' },
    { namespace: 'actions', key: 'send' },
    { kind: 'Trans', namespace: 'common', key: 'hello', line: 12 },
  ])
  expect(report.items.map((item) => item.text)).not.toContain('Hello there')
})
it('reports dynamic and ambiguous uses without matching unrelated symbols', async () => {
  put(
    'App.tsx',
    `import * as I from 'react-i18next'
import {useTranslation} from 'other'
const {t}=useTranslation()
t('wrong')
const hook=I.useTranslation
const x=hook('cart')
x.t(variable)
x.t('hello',{...options})
const [y]=hook(runtime)
y('unknown')
const {t:z}=hook('cart',{keyPrefix:prefix})
z('unknown')
const label=<><I.Trans ns="cart" i18nKey={key}/><I.Trans {...props} i18nKey="bad"/></>`,
  )
  const refs = (await session.scan()).i18next
  expect(refs?.map((ref) => ref.line)).toEqual([7, 8, 10, 12, 13, 13])
  expect(refs?.every((ref) => ref.reason && !ref.key)).toBe(true)
})
it('respects workspace scope and invalidates cached analysis when separators change', async () => {
  put('../../packages/ui/package.json', '{"name":"@demo/ui"}')
  put(
    '../../packages/ui/Nav.jsx',
    `import {Trans} from 'react-i18next'
 export const Nav=()=> <Trans i18nKey={'nav|home.title'}/>`,
  )
  expect((await session.scan()).i18next).toEqual([])
  put('i18n-studio.workspaces.json', '{"packages":["packages/ui"]}')
  expect((await session.scan()).i18next).toMatchObject([
    { path: '@workspace/packages/ui/Nav.jsx', namespace: 'nav', key: 'home.title' },
  ])
  put('i18n.ts', "import i from 'i18next';i.init({nsSeparator:false,keySeparator:false})")
  expect((await session.scan()).i18next).toMatchObject([
    { namespace: 'translation', key: 'nav|home.title' },
  ])
})
it('does not guess dynamic configuration or enable native scanning for mixed runtimes', async () => {
  put(
    'App.tsx',
    `import {useTranslation} from 'react-i18next'
 const {t}=useTranslation()
 t('hi')`,
  )
  put('i18n.ts', "import i from 'i18next';i.init({defaultNS:current})")
  expect((await session.scan()).i18next?.[0]?.reason).toBeTruthy()
  put(
    'package.json',
    '{"dependencies":{"react":"19","vite":"8","react-dom":"19","i18next":"25","react-i18next":"15","use-intl":"4"}}',
  )
  expect((await session.scan()).i18next).toBeUndefined()
})

it('flags competing translators and mutable aliases without inferring a namespace', async () => {
  put(
    'App.tsx',
    `import {useTranslation} from 'react-i18next'
 const {t:a}=useTranslation('a')
 const {t:b}=useTranslation('b')
 const choose=flag?a:b
 choose('title')
 let change=a
 change('subtitle')
 const {t}=useTranslation(['cart','profile'])
 t('title',{ns:['cart','profile']})`,
  )
  const refs = (await session.scan()).i18next
  expect(refs?.map((ref) => ref.line)).toEqual([5, 7, 9])
  expect(refs?.every((ref) => ref.reason && !ref.key)).toBe(true)
})
it('honors explicit Trans bindings, disabled namespace separators and literal prefix resets', async () => {
  put('i18n.ts', "import i from 'i18next';i.init({nsSeparator:false})")
  put(
    'App.tsx',
    `import {Trans,useTranslation} from 'react-i18next'
 const {t}=useTranslation('cart',{keyPrefix:'total'})
 t('home:title',{keyPrefix:'',ns:'nav'})
 const node=<Trans t={t} i18nKey="tax"/>
 const other=<Trans ns="items" i18nKey="stock"/>
 const missing=<Trans>Hello</Trans>`,
  )
  expect((await session.scan()).i18next).toMatchObject([
    { namespace: 'nav', key: 'home:title' },
    { namespace: 'cart', key: 'total.tax' },
    { namespace: 'items', key: 'stock' },
    { reason: 'Dynamic key' },
  ])
})
it('marks a partial report for oversized references', async () => {
  put(
    'App.tsx',
    `import {useTranslation} from 'react-i18next'
 const {t}=useTranslation('cart')
 t('${'x'.repeat(501)}')`,
  )
  const report = await session.scan()
  expect(report.limited).toBe(true)
  expect(report.skipped).toBe(1)
})

it('uses the configured default for an omitted namespace but respects shadowed undefined', async () => {
  put(
    'App.tsx',
    `import {useTranslation} from 'react-i18next'
 const {t}=useTranslation(undefined,{keyPrefix:'main'})
 t('title')
 function Other(undefined){const [label]=useTranslation(undefined);label('ambiguous')}`,
  )
  expect((await session.scan()).i18next).toMatchObject([
    { namespace: 'common', key: 'main/title' },
    { reason: 'Dynamic namespace' },
  ])
})
it('reports missing default namespace evidence without discarding explicit scopes', async () => {
  put('i18n.ts', '')
  put(
    'App.tsx',
    `import {useTranslation} from 'react-i18next'
 const {t}=useTranslation()
 t('title')
 useTranslation('cart').t('price')`,
  )
  expect((await session.scan()).i18next).toMatchObject([
    { reason: 'Check default namespace' },
    { namespace: 'cart', key: 'price' },
  ])
})
