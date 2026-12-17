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
