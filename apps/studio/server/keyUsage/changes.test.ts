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
  return { read, write, json, review: session.review, apply: session.apply }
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
