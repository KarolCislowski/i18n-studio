import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { metadataStore, metadataKeyEdit } from './metadata'
const roots: string[] = []
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'i18n-notes-'))
  roots.push(root)
  return { root, store: metadataStore(root), file: join(root, 'i18n-studio.metadata.json') }
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
const context = {
  description: 'Payment action',
  usage: 'Checkout footer',
  tone: 'Formal',
  limit: 8,
}
const terms = [{ avoid: 'Köp', preferred: 'Betala' }]
const value = { ...context, review: 'Approved', terms }
it('shares key context across languages and glossary terms across keys without sharing approvals', () => {
  const { store, file } = setup()
  const initial = store.read('ui.pay', 'sv', 'Betala')
  expect(existsSync(file)).toBe(false)
  const next = store.save('ui.pay', 'sv', 'Betala', value, initial.revision)
  expect(next.value).toEqual(value)
  expect(store.read('ui.pay', 'pl', 'Zapłać').value).toEqual({
    ...context,
    terms: [],
    review: 'Unreviewed',
  })
  expect(store.read('ui.buy', 'sv', 'Köp').value).toMatchObject({
    description: '',
    terms,
    review: 'Unreviewed',
  })
  expect(store.read('ui.pay', 'sv', 'Betala nu').value.review).toBe('Needs review')
  expect(store.read('ui.pay', 'sv', 'Betala').value.review).toBe('Approved')
})
it('refuses stale metadata and changed translations and preserves the latest file', () => {
  const { store, file } = setup()
  const { revision } = store.read('ui.pay', 'sv', 'Betala')
  const next = store.save('ui.pay', 'sv', 'Betala', value, revision)
  const saved = readFileSync(file, 'utf8')
  expect(() => store.save('ui.pay', 'sv', 'Betala', { ...value, tone: '' }, revision)).toThrow(
    /changed/i,
  )
  expect(() => store.save('ui.pay', 'sv', 'New', value, next.revision)).toThrow(/changed/i)
  expect(readFileSync(file, 'utf8')).toBe(saved)
})
it('rejects invalid limits, incomplete terms and unknown statuses', () => {
  const { store, file } = setup()
  const { revision } = store.read('ui.pay', 'sv', 'Betala')
  for (const invalid of [
    { limit: 0 },
    { limit: 1.5 },
    { terms: [{ avoid: 'a', preferred: '' }] },
    { review: 'unknown' },
  ]) {
    expect(() => store.save('ui.pay', 'sv', 'Betala', { ...value, ...invalid }, revision)).toThrow()
  }
  expect(existsSync(file)).toBe(false)
})
it('leaves malformed files and symbolic links untouched', () => {
  const { file, store } = setup()
  writeFileSync(file, '{}')
  expect(() => store.read('ui.pay', 'sv', 'Betala')).toThrow()
  const other = setup()
  symlinkSync(file, other.file)
  expect(() => other.store.read('ui.pay', 'sv', 'Betala')).toThrow(/regular/i)
  expect(readFileSync(file, 'utf8')).toBe('{}')
})
it('preserves independent edits to other languages and keys', () => {
  const { store } = setup()
  const first = store.read('ui.pay', 'sv', 'Betala')
  const second = store.read('ui.buy', 'pl', 'Kup')
  store.save('ui.pay', 'sv', 'Betala', value, first.revision)
  store.save(
    'ui.buy',
    'pl',
    'Kup',
    { ...value, terms: [], description: 'Buy product' },
    second.revision,
  )
  expect(store.read('ui.pay', 'sv', 'Betala').value).toEqual(value)
  expect(store.read('ui.buy', 'sv', 'Köp').value).toMatchObject({
    description: 'Buy product',
    terms,
  })
})

it('merges reversible occurrence exclusions with translation metadata and rejects invalid IDs', () => {
  const { store, file } = setup()
  const id = 'a'.repeat(64)
  const initial = store.read('ui.pay', 'sv', 'Betala')
  expect(store.exclusions()).toEqual([])
  expect(existsSync(file)).toBe(false)
  expect(() => store.setExcluded('bad', true)).toThrow()
  store.setExcluded(id, true)
  store.save('ui.pay', 'sv', 'Betala', value, initial.revision)
  expect(store.setExcluded(id, true)).toEqual([id])
  expect(store.setExcluded(id, false)).toEqual([])
  expect(store.read('ui.pay', 'sv', 'Betala').value).toEqual(value)
})

it.each(['', '\t'])('keeps metadata formatting during a move using indent %j', (indent) => {
  const { root, file } = setup()
  const from = JSON.stringify(
    { version: 1, messages: { pay: context }, reviews: {}, glossary: {} },
    null,
    indent,
  ).replaceAll('\n', '\r\n')
  writeFileSync(file, from)
  expect(metadataKeyEdit(root, 'pay', 'confirm')?.to).toBe(from.replace('"pay"', '"confirm"'))
})

const rows = [
  { key: 'ui.pay', values: { sv: 'Betala', pl: 'Zapłać' } },
  { key: 'ui.buy', values: { sv: 'Köp', pl: ' ' } },
]
it('reviews selected translations in one language without replacing notes or other languages', () => {
  const { store } = setup()
  store.save('ui.pay', 'sv', 'Betala', value, store.read('ui.pay', 'sv', 'Betala').revision)
  const snapshot = store.table(rows)
  expect(snapshot.rows[0]?.reviews.sv).toBe('Approved')
  const result = store.table(rows, {
    revision: snapshot.revision,
    keys: ['ui.pay', 'ui.buy'],
    locale: 'sv',
    status: 'Needs review',
  })
  expect(result.rows.map((row) => row.reviews.sv)).toEqual(['Needs review', 'Needs review'])
  expect(store.read('ui.pay', 'sv', 'Betala').value).toEqual({ ...value, review: 'Needs review' })
  expect(store.read('ui.pay', 'pl', 'Zapłać').value.review).toBe('Unreviewed')
})
it('refuses the whole review batch on blank, absent, invalid or stale input', () => {
  const { store, file } = setup()
  const action = {
    revision: store.table(rows).revision,
    keys: ['ui.pay', 'ui.buy'],
    locale: 'sv',
    status: 'Approved',
  }
  for (const change of [
    { locale: 'pl' },
    { keys: ['ui.pay', 'absent'] },
    { keys: [] },
    { status: 'invalid' },
    { locale: 'constructor' },
  ]) {
    expect(() => store.table(rows, { ...action, ...change })).toThrow()
  }
  expect(() => store.table([rows[0]!, { key: 'ui.buy', values: { sv: 'Ny' } }], action)).toThrow(
    /changed/,
  )
  expect(existsSync(file)).toBe(false)
  store.table(rows, action)
  expect(() => store.table(rows, { ...action, status: 'Unreviewed' })).toThrow(/changed/)
})
