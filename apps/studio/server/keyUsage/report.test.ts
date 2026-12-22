import { afterEach, expect, it } from 'vitest'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, unlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { usageScanner } from './report'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'usage-'))
  roots.push(root)
  const write = (file: string, text: string) => writeFileSync(join(root, file), text)
  const scan = usageScanner(root, ['en', 'pl'], () =>
    ['cart.pay', 'cart.other', 'common.cancel', 'cart.status.ready'].map((key) => ({
      key,
      values: key === 'cart.pay' ? { en: 'Pay' } : { en: 'Text', pl: 'Tekst' },
    })),
  )
  return { root, write, scan }
}
it('resolves scoped client, server and rich calls without confusing shadowed functions', async () => {
  const { write, scan } = fixture()
  write(
    'Cart.tsx',
    `import {useTranslations as use} from 'next-intl'
export const Cart=()=>{
  const label=use('cart')
  function other(label:any){return label('ignore')}
  return <button>{label.rich('pay')}</button>
}`,
  )
  write(
    'Page.ts',
    `import {getTranslations as get} from 'next-intl/server'
export async function Page(){const t=await get({locale:'en',namespace:'cart'});return [t('pay'), t.has('missing')]}`,
  )
  write(
    'shop.jsx',
    `import {createTranslator} from 'next-intl'
function Shop(){const tr=createTranslator({messages,locale});return tr.raw('common.cancel')}`,
  )
  const report = await scan(new AbortController().signal)
  expect(report.keys.map((row) => row.key)).toEqual([
    'cart.missing',
    'cart.other',
    'cart.pay',
    'cart.status.ready',
    'common.cancel',
  ])
  const pay = report.keys.find((row) => row.key === 'cart.pay')!
  expect(pay.missing).toEqual(['pl'])
  expect(pay.uses).toHaveLength(2)
  expect(pay.uses).toContainEqual(
    expect.objectContaining({ path: 'Cart.tsx', component: 'Cart', line: 5, column: 19 }),
  )
  expect(report.keys[0]).toMatchObject({ missing: ['en', 'pl'], status: 'used' })
  expect(report.keys.at(-1)).toMatchObject({ status: 'used' })
  expect(report.dynamic).toEqual([])
})
it('limits uncertainty to the possible prefix, refreshes the index and respects exclusions', async () => {
  const { root, write, scan } = fixture()
  mkdirSync(join(root, 'archive'))
  write('.i18n-studioignore', 'archive')
  const client =
    "import {useTranslations} from 'next-intl';export function Cart(){const t=useTranslations('cart');"
  write('archive/file.ts', client + "return t('other')}")
  write('Cart.tsx', client + 'return t(`status.${state}`)}')
  const run = () => scan(new AbortController().signal)
  const first = await run()
  expect(first.dynamic).toMatchObject([{ prefix: 'cart.status.', component: 'Cart' }])
  expect(first.keys.map((row) => row.status)).toEqual(['unused', 'unused', 'uncertain', 'unused'])
  expect((await run()).reused).toBe(1)
  write('Cart.tsx', client + 'return t(name)}')
  expect((await run()).keys.map((row) => row.status)).toEqual([
    'uncertain',
    'uncertain',
    'uncertain',
    'unused',
  ])
  write('Cart.tsx', client.replace("'cart'", 'scope') + "return t('title')}")
  expect((await run()).keys.every((row) => row.status === 'uncertain')).toBe(true)
  unlinkSync(join(root, 'Cart.tsx'))
  expect((await run()).dynamic).toEqual([])
  write('large.ts', ' '.repeat(262145))
  expect((await run()).keys.every((row) => row.status === 'uncertain')).toBe(true)
  await expect(scan(AbortSignal.abort())).rejects.toThrow()
})

it('protects descendants of raw object reads and flags escaped translators', async () => {
  const { write, scan } = fixture()
  write(
    'Cart.tsx',
    `import {useTranslations} from 'next-intl'
 function Cart(){const t=useTranslations('cart'); return t.raw('status')}
 function Settings(){const label=useTranslations('common');return render(label)}`,
  )
  const report = await scan(new AbortController().signal)
  expect(report.keys.map((row) => [row.key, row.status])).toEqual([
    ['cart.other', 'unused'],
    ['cart.pay', 'unused'],
    ['cart.status.ready', 'uncertain'],
    ['common.cancel', 'uncertain'],
  ])
  expect(report.dynamic.map((ref) => ref.prefix)).toEqual(['cart.status.', 'common.'])
})

it('does not trust an incomplete parse or cache failed analysis', async () => {
  const { write, scan } = fixture()
  write(
    'Cart.tsx',
    "import {useTranslations} from 'next-intl';function Cart(){const t=useTranslations(",
  )
  const run = () => scan(new AbortController().signal)
  expect((await run()).skipped).toBe(1)
  expect((await run()).reused).toBe(0)
  write(
    'Cart.tsx',
    "import {useTranslations} from 'next-intl';function Cart(){return useTranslations('cart')('pay')}",
  )
  expect((await run()).keys.find((row) => row.key === 'cart.pay')?.status).toBe('used')
})

it('rejects invalid exclusions and allows a clean retry', async () => {
  const { write, scan } = fixture()
  write('.i18n-studioignore', '../')
  await expect(scan(new AbortController().signal)).rejects.toThrow(/studioignore/)
  write('.i18n-studioignore', '')
  expect((await scan(new AbortController().signal)).keys).toHaveLength(4)
})

it('includes media descriptions in catalog usage without treating them as editable JSX', async () => {
  const { root, write } = fixture()
  mkdirSync(join(root, 'media'))
  write(
    'media/manifest.json',
    JSON.stringify({
      banner: { type: 'image', shared: '/banner.jpg', accessibility: { altKey: 'cover.alt' } },
    }),
  )
  const scan = usageScanner(
    root,
    ['en'],
    () => [{ key: 'cover.alt', values: { en: 'Cover' } }],
    root,
  )
  expect((await scan(new AbortController().signal)).keys[0]).toMatchObject({
    status: 'used',
    uses: [],
    media: true,
  })
})
