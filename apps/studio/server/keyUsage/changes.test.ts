import { usageScanner } from './report'
import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { afterEach, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { keyChanges } from './changes'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const client =
  "import {useTranslations as use} from 'next-intl'; export function Cart(){const t=use('cart');"
const source = client + "return [t('pay'),t.rich('pay'),t('other'),'pay']}"
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'keys-'))
  roots.push(root)
  const write = (path: string, data: string) => writeFileSync(join(root, path), data)
  const read = (path: string) => readFileSync(join(root, path), 'utf8')
  const json = (path: string) => JSON.parse(read(path))
  const directory = join(root, 'locales')
  const features = { shop: join(root, 'shop') }
  mkdirSync(directory)
  mkdirSync(features.shop)
  write('locales/en.json', '{"cart":{"pay":"Pay","other":"Other"},"old":"Old"}')
  write('locales/pl.json', '{"cart":{"pay":"Zapłać"}}')
  write('shop/en.json', '{"title":"Title"}')
  write('shop/pl.json', '{}')
  write('Cart.tsx', source)
  const session = keyChanges(root, directory, ['en', 'pl'], features, { 'cart.other': ['link'] })
  return {
    read,
    write,
    json,
    async split(indices: number[]) {
      const locales = ['en', 'pl']
      const scan = usageScanner(root, locales, () =>
        jsonCatalogs(directory, locales, features).list(),
      )
      const report = await scan(new AbortController().signal)
      const row = report.keys.find((row) => row.key === 'cart.pay')!
      return { key: row.key, target: 'cart.submit', split: { revision: row.revision, indices } }
    },
    compare: session.compare,
    review: session.review,
    apply: session.apply,
  }
}
const move = { key: 'cart.pay', target: 'shop.buy' }
const remove = { key: 'old', target: null }
it('reviews one feature move across all locales and calls without touching siblings', async () => {
  const { read, write, json, review, apply } = fixture()
  const metadata = 'i18n-studio.metadata.json'
  write(
    metadata,
    JSON.stringify({
      version: 1,
      messages: { 'cart.pay': { description: 'Card', tone: '', usage: '', limit: null } },
      reviews: { 'cart.pay': { pl: { hash: 'abc', status: 'Approved' } } },
      glossary: {},
    }),
  )
  write(
    'Page.ts',
    "import {getTranslations} from 'next-intl/server';async function Page(){const tr=await getTranslations();return tr.has('cart.pay')}",
  )
  const preview = await review(move)
  expect(preview.files).toHaveLength(7)
  expect(read('Cart.tsx')).toBe(source)
  expect(json('shop/pl.json')).toEqual({})
  await apply(preview.token)
  expect(read('Cart.tsx')).toContain(
    "use();return [t('shop.buy'),t.rich('shop.buy'),t('cart.other'),'pay']",
  )
  expect(read('Page.ts')).toContain("tr.has('shop.buy')")
  expect(json('locales/en.json')).toEqual({ cart: { other: 'Other' }, old: 'Old' })
  expect(json('locales/pl.json')).toEqual({})
  expect(json('shop/en.json')).toEqual({ title: 'Title', buy: 'Pay' })
  expect(json('shop/pl.json')).toEqual({ buy: 'Zapłać' })
  expect(json(metadata).reviews['shop.buy'].pl.status).toBe('Approved')
  expect(json(metadata).messages['shop.buy'].description).toBe('Card')
  expect(json(metadata).messages['cart.pay']).toBeUndefined()
  await expect(apply(preview.token)).rejects.toThrow()
  const reverse = await review({ key: 'shop.buy', target: 'payments.send' })
  await apply(reverse.token)
  expect(json('locales/pl.json')).toEqual({ payments: { send: 'Zapłać' } })
})
it('renames in place and deletes only present locales after explicit review', async () => {
  const { review, apply, read, json } = fixture()
  const rename = await review({ key: 'cart.pay', target: 'cart.submit' })
  await apply(rename.token)
  expect(read('Cart.tsx')).toBe(client + "return [t('submit'),t.rich('submit'),t('other'),'pay']}")
  const del = await review(remove)
  expect(del.files).toEqual(['locales/en.json'])
  expect(json('locales/en.json').old).toBe('Old')
  await apply(del.token)
  expect(json('locales/en.json')).toEqual({ cart: { submit: 'Pay', other: 'Other' } })
})
it('blocks active, dynamic, incomplete, colliding and configured changes', async () => {
  const { review, write } = fixture()
  for (const target of [
    null,
    'shop.title',
    'cart',
    'cart.pay.more',
    '__proto__.key',
    'cart.pay',
    '',
  ])
    await expect(review({ ...move, target })).rejects.toThrow()
  await expect(review({ key: 'cart.other', target: 'cart.another' })).rejects.toThrow(/rich text/i)
  await expect(review({ key: 'old' })).rejects.toThrow()
  write('Cart.tsx', client + "return [t('pay'),t(status)]}")
  await expect(review(move)).rejects.toThrow(/dynamic/i)
  write('Cart.tsx', client.replace("'cart'", '') + 'return t(status)}')
  await expect(review(remove)).rejects.toThrow(/dynamic/i)
  write('Cart.tsx', ' '.repeat(262145))
  await expect(review(remove)).rejects.toThrow(/scan/i)
})
it('rechecks new usages, source revisions and late catalog edits before writing', async () => {
  const { review, apply, write, read, json } = fixture()
  const plan = await review(move)
  await expect(apply('forged')).rejects.toThrow()
  const first = await review(move)
  expect(first.token).not.toBe(plan.token)
  write('Cart.tsx', source + ' ')
  await expect(apply(first.token)).rejects.toThrow()
  expect(json('shop/pl.json')).toEqual({})
  const next = await review(move)
  write('shop/pl.json', '{"x":"Inne"}')
  await expect(apply(next.token)).rejects.toThrow()
  expect(read('Cart.tsx')).toBe(source + ' ')
  expect(json('locales/en.json').cart.pay).toBe('Pay')
  const del = await review(remove)
  write('New.ts', client.replace("'cart'", '') + "return t('old')}")
  await expect(apply(del.token)).rejects.toThrow()
  expect(json('locales/en.json').old).toBe('Old')
})

it('rolls back catalog replacements when the last source cannot create a temporary sibling', async () => {
  const { write, review, apply, read } = fixture()
  const file = 'Z'.repeat(230) + '.tsx'
  write(file, source)
  const plan = await review(move)
  const original = plan.files.map(read)
  await expect(apply(plan.token)).rejects.toThrow(/could not apply/i)
  expect(plan.files.map(read)).toEqual(original)
})
it('protects unresolved exported translators and explicit inspection markers', async () => {
  const { write, review } = fixture()
  write(
    'extra.ts',
    "import {useTranslations} from 'next-intl'; export const translate=useTranslations()",
  )
  await expect(review(remove)).rejects.toThrow()
  write('extra.ts', '')
  write('Marker.tsx', 'export function Marker(){return <b data-i18n-key="old">Label</b>}')
  await expect(review(remove)).rejects.toThrow()
})
it('moves a server call while preserving locale and related calls', async () => {
  const { write, review, apply, read } = fixture()
  write(
    'Server.ts',
    "import {getTranslations} from 'next-intl/server';async function Page(){const msg=await getTranslations({locale,namespace:'cart'});return msg('pay')}",
  )
  await apply((await review(move)).token)
  expect(read('Server.ts')).toContain("getTranslations({locale});return msg('shop.buy')")
})

it('includes namespace and sibling rewrites in the review', async () => {
  const { review } = fixture()
  const result = await review(move)
  expect(result.replacements.map((item) => [item.before, item.after])).toEqual([
    ["'cart'", ''],
    ["'pay'", "'shop.buy'"],
    ["'pay'", "'shop.buy'"],
    ["'other'", "'cart.other'"],
  ])
})

it('rejects moving outside a translator with an explicitly restricted message set', async () => {
  const { review, write } = fixture()
  write(
    'Cart.tsx',
    "import {createTranslator} from 'next-intl'; const t=createTranslator({messages:{cart},namespace:'cart'});t('pay')",
  )
  await expect(review(move)).rejects.toThrow(/messages/i)
})
it('prevents deletion for unresolved module and factory aliases', async () => {
  const { write, review } = fixture()
  for (const source of [
    "import * as intl from 'next-intl'; const t=intl.useTranslations();t('old')",
    "import {useTranslations as use} from 'next-intl'; const get=use;get()('old')",
    "const {useTranslations}=require('next-intl');useTranslations()('old')",
    "import {useTranslations} from 'next-intl';const t=useTranslations();const obj={t};obj.t('old')",
  ]) {
    write('Indirect.ts', source)
    await expect(review(remove)).rejects.toThrow()
  }
})

it('keeps explicit accessibility markers and ignored directories safe', async () => {
  const { write, review } = fixture()
  write('Label.tsx', 'export function Label(){return <b data-i18n-aria-description="old"/>}')
  await expect(review(remove)).rejects.toThrow()
  write('Label.tsx', '')
  write('.i18n-studioignore', 'shop')
  await expect(review(remove)).rejects.toThrow(/ignored directories/)
})

const pair = { key: 'cart.pay', target: 'shop.title' }
it('merges into a feature after independent locale decisions and preserves existing destination calls', async () => {
  const { write, read, json, compare, review, apply } = fixture()
  write('shop/pl.json', '{"title":"Opłać"}')
  const other =
    "import {useTranslations} from 'next-intl';function Shop(){return useTranslations('shop')('title')}"
  write('Shop.ts', other)
  const comparison = compare(pair)
  expect(comparison.conflicts).toEqual(['en', 'pl'])
  const merge = { revision: comparison.revision, choices: { en: 'source', pl: 'target' } }
  const plan = await review({ ...pair, merge })
  expect(plan.values).toEqual({ en: 'Pay', pl: 'Opłać' })
  expect(plan.destinationUses).toHaveLength(1)
  expect(read('Cart.tsx')).toBe(source)
  expect(json('shop/en.json').title).toBe('Title')
  await apply(plan.token)
  expect(json('locales/en.json')).toEqual({ cart: { other: 'Other' }, old: 'Old' })
  expect(json('shop/en.json').title).toBe('Pay')
  expect(json('shop/pl.json').title).toBe('Opłać')
  expect(read('Cart.tsx')).toContain("t('shop.title'),t.rich('shop.title'),t('cart.other')")
  expect(read('Shop.ts')).toBe(other)
  await expect(apply(plan.token)).rejects.toThrow()
})
it('combines complementary languages and equal values within one catalog without inventing translations', async () => {
  const { write, json, compare, review, apply } = fixture()
  write('locales/en.json', '{"cart":{"pay":"Pay","submit":"Pay","other":"Other"},"old":"Old"}')
  const request = { key: 'cart.pay', target: 'cart.submit' }
  const { revision, conflicts } = compare(request)
  expect(conflicts).toEqual([])
  await apply((await review({ ...request, merge: { revision, choices: {} } })).token)
  expect(json('locales/en.json')).toEqual({ cart: { submit: 'Pay', other: 'Other' }, old: 'Old' })
  expect(json('locales/pl.json')).toEqual({ cart: { submit: 'Zapłać' } })
  const next = { key: 'old', target: 'cart.submit' }
  const plan = await review({
    ...next,
    merge: { revision: compare(next).revision, choices: { en: 'source' } },
  })
  expect(plan.values).toEqual({ en: 'Old', pl: 'Zapłać' })
  await apply(plan.token)
  expect(json('locales/pl.json')).toEqual({ cart: { submit: 'Zapłać' } })
})
it('refuses silent overwrites, invalid merge targets, unresolved choices and stale comparisons', async () => {
  const { write, compare, review, apply, json } = fixture()
  await expect(review(pair)).rejects.toThrow()
  expect(() => compare(move)).toThrow()
  const { revision } = compare(pair)
  for (const choices of [
    {},
    { en: 'unknown' },
    { en: 'source', pl: 'target' },
    { en: 'target', xx: 'source' },
  ]) {
    await expect(review({ ...pair, merge: { revision, choices } })).rejects.toThrow()
  }
  const request = { ...pair, merge: { revision, choices: { en: 'source' } } }
  const plan = await review(request)
  write('shop/en.json', '{"title":"Changed"}')
  await expect(apply(plan.token)).rejects.toThrow()
  await expect(review(request)).rejects.toThrow()
  expect(json('locales/en.json').cart.pay).toBe('Pay')
  write('shop/en.json', '{"title":"Pay {amount}"}')
  expect(() => compare(pair)).toThrow(/ICU/)
  write('shop/en.json', '{"title":"Title"}')
  write('Other.ts', client.replace("'cart'", "'shop'") + 'return t(status)}')
  await expect(review(request)).rejects.toThrow(/dynamic/i)
})
it('requires a decision for differing context and follows each selected review', async () => {
  const { write, json, compare, review, apply } = fixture()
  const file = 'i18n-studio.metadata.json'
  const context = { description: 'Payment', tone: '', usage: '', limit: null }
  const a = { status: 'Needs review', hash: 'abc' }
  const b = { status: 'Approved', hash: 'def' }
  write(
    file,
    JSON.stringify({
      version: 1,
      messages: { 'cart.pay': context, 'shop.title': { ...context, description: 'Shop' } },
      reviews: { 'cart.pay': { en: a, pl: b }, 'shop.title': { en: b } },
      glossary: {},
    }),
  )
  const { revision } = compare(pair)
  const merge = { revision, choices: { en: 'source' } }
  await expect(review({ ...pair, merge })).rejects.toThrow(/context/i)
  await apply((await review({ ...pair, merge: { ...merge, context: 'target' } })).token)
  expect(json(file).messages).toEqual({ 'shop.title': { ...context, description: 'Shop' } })
  expect(json(file).reviews).toEqual({ 'shop.title': { en: a, pl: b } })
})

it('keeps the only review on identical text, shows selected guidance and leaves mutual gaps empty', async () => {
  const { write, json, compare, review, apply } = fixture()
  const request = { key: 'old', target: 'shop.title' }
  write('shop/en.json', '{"title":"Old"}')
  const context = { description: 'Previously saved', tone: '', usage: '', limit: null }
  const file = 'i18n-studio.metadata.json'
  const entry = { status: 'Needs review', hash: 'abc' }
  write(
    file,
    JSON.stringify({
      version: 1,
      messages: { old: context },
      reviews: { old: { en: entry } },
      glossary: {},
    }),
  )
  const plan = await review({
    ...request,
    merge: { revision: compare(request).revision, choices: {} },
  })
  expect(plan.context).toEqual(context)
  expect(plan.values).toEqual({ en: 'Old' })
  await apply(plan.token)
  expect(json(file).reviews).toEqual({ 'shop.title': { en: entry } })
  expect(json('shop/pl.json')).toEqual({})
})

it('restores both sides of a merge when a late source write fails', async () => {
  const { write, read, compare, review, apply } = fixture()
  write('Z'.repeat(230) + '.tsx', source)
  const plan = await review({
    ...pair,
    merge: { revision: compare(pair).revision, choices: { en: 'source' } },
  })
  const before = plan.files.map(read)
  await expect(apply(plan.token)).rejects.toThrow(/could not apply/i)
  expect(plan.files.map(read)).toEqual(before)
})

it('rejects new destination usages and context changes after preview', async () => {
  const { write, compare, review, apply } = fixture()
  const request = {
    ...pair,
    merge: { revision: compare(pair).revision, choices: { en: 'source' } },
  }
  const plan = await review(request)
  write('New.ts', client.replace("'cart'", "'shop'") + "return t('title')}")
  await expect(apply(plan.token)).rejects.toThrow(/changed/i)
  const next = await review(request)
  write(
    'i18n-studio.metadata.json',
    JSON.stringify({
      version: 1,
      messages: { 'shop.title': { description: 'Shop', tone: '', usage: '', limit: null } },
      reviews: {},
      glossary: {},
    }),
  )
  await expect(apply(next.token)).rejects.toThrow(/changed/i)
})

it('splits the second call on a line and preserves sibling uses and original metadata', async () => {
  const { write, read, json, split, review, apply } = fixture()
  const file = 'i18n-studio.metadata.json'
  const metadata = JSON.stringify({
    version: 1,
    messages: { 'cart.pay': { description: 'Payment', tone: '', usage: '', limit: null } },
    reviews: { 'cart.pay': { pl: { hash: 'abc', status: 'Approved' } } },
    glossary: {},
  })
  write(file, metadata)
  const request = await split([1])
  const preview = await review(request)
  expect(preview.splitting).toBe(true)
  expect(preview.uses).toHaveLength(1)
  expect(preview.uses[0]?.call).toBe('t.rich')
  expect(preview.remaining).toBe(1)
  expect(preview.replacements).toHaveLength(1)
  expect(read('Cart.tsx')).toBe(source)
  expect(json('locales/en.json').cart.submit).toBeUndefined()
  await apply(preview.token)
  expect(read('Cart.tsx')).toBe(client + "return [t('pay'),t.rich('submit'),t('other'),'pay']}")
  expect(json('locales/en.json').cart).toEqual({ pay: 'Pay', submit: 'Pay', other: 'Other' })
  expect(json('locales/pl.json').cart).toEqual({ pay: 'Zapłać', submit: 'Zapłać' })
  expect(read(file)).toEqual(metadata)
  await expect(apply(preview.token)).rejects.toThrow()
})

it('copies only present locales across features and preserves unselected calls across files', async () => {
  const { write, read, json, split, review, apply } = fixture()
  write('locales/pl.json', '{}')
  write('Other.ts', client + "return t('pay')}")
  write('Z.ts', source)
  const original = read('locales/en.json')
  const plan = await review({ ...(await split([0, 4])), target: 'shop.buy' })
  expect(plan.files.sort()).toEqual(['Cart.tsx', 'Z.ts', 'shop/en.json'])
  await apply(plan.token)
  expect(read('Cart.tsx')).toContain("t('shop.buy'),t.rich('cart.pay'),t('cart.other')")
  expect(read('Z.ts')).toContain("t('cart.pay'),t.rich('shop.buy'),t('cart.other')")
  expect(read('Other.ts')).toBe(client + "return t('pay')}")
  expect(json('shop/en.json')).toEqual({ title: 'Title', buy: 'Pay' })
  expect(json('shop/pl.json')).toEqual({})
  expect(read('locales/en.json')).toBe(original)
})
it('refuses invalid split requests, collisions and stale selections before review', async () => {
  const { split, review, write, read } = fixture()
  const request = await split([0])
  for (const indices of [[], [0, 1], [1, 1], [2], [-1], [0.2], ['0']])
    await expect(review({ ...request, split: { ...request.split, indices } })).rejects.toThrow()
  for (const extra of [
    { target: null },
    { target: 'shop.title' },
    { target: 'cart.pay' },
    { merge: {} },
    { split: null },
    { split: {} },
  ])
    await expect(review({ ...request, ...extra })).rejects.toThrow()
  write('Cart.tsx', source.replace("'other'", "'order'"))
  await expect(review(request)).rejects.toThrow(/scan again/i)
  write('Cart.tsx', source)
  write('locales/pl.json', '{"cart":{"pay":"Kup"}}')
  await expect(review(request)).rejects.toThrow(/scan again/i)
  expect(read('Cart.tsx')).toBe(source)
})
it('rejects new uses after review and restores the catalog if a selected source write fails', async () => {
  const { split, review, write, read, apply } = fixture()
  const first = await review(await split([0]))
  const file = 'Z'.repeat(230) + '.tsx'
  write(file, source)
  await expect(apply(first.token)).rejects.toThrow()
  const next = await review(await split([0, 2]))
  const before = next.files.map(read)
  await expect(apply(next.token)).rejects.toThrow(/could not apply/i)
  expect(next.files.map(read)).toEqual(before)
})

it('distinguishes a label from a button using the same translator on the same line', async () => {
  const { write, review, split, apply, read } = fixture()
  const jsx = client + "return <><label>{t('pay')}</label><button>{t('pay')}</button></>}"
  write('Cart.tsx', jsx)
  const plan = await review(await split([1]))
  expect(plan.uses[0]).toMatchObject({ role: 'Button', component: 'Cart', call: 't' })
  await apply(plan.token)
  expect(read('Cart.tsx')).toBe(jsx.replace("<button>{t('pay')}", "<button>{t('submit')}"))
})
it('blocks split metadata collisions and a dynamic reference to the proposed destination', async () => {
  const { write, review, split } = fixture()
  const request = await split([0])
  write(
    'i18n-studio.metadata.json',
    JSON.stringify({
      version: 1,
      messages: { 'cart.submit': { description: 'Existing', tone: '', usage: '', limit: null } },
      reviews: {},
      glossary: {},
    }),
  )
  await expect(review(request)).rejects.toThrow(/metadata/)
  write('Dynamic.ts', client.replace("'cart'", "'shop'") + 'return t(status)}')
  await expect(review({ ...request, target: 'shop.buy' })).rejects.toThrow(/dynamic/i)
})

it('protects translation keys still used by media', async () => {
  const { review, write } = fixture()
  mkdirSync(join(roots.at(-1)!, 'locales/media'))
  write(
    'locales/media/manifest.json',
    JSON.stringify({
      hero: { type: 'image', shared: '/hero.png', accessibility: { altKey: 'old' } },
    }),
  )
  await expect(review(remove)).rejects.toThrow(/media/i)
})
