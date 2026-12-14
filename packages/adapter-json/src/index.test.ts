import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { jsonCatalogs } from './index'

const original = '{\r\n  "ui": { "save" : "Same", "other":"Same" }\r\n}\r\n'
let dir: string
let file: string
let catalogs: ReturnType<typeof jsonCatalogs>
beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), 'studio-json-'))
  file = join(dir, 'pl.json')
  writeFileSync(file, original)
  catalogs = jsonCatalogs(dir, ['pl', 'sv'])
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

it('changes only the selected string and returns its new revision', () => {
  const entry = catalogs.read('pl', 'ui.save')
  expect(entry.value).toBe('Same')
  const value = 'Zapisz "teraz"\n✓'
  const result = catalogs.save('pl', 'ui.save', value, entry.revision)
  expect(readFileSync(file, 'utf8')).toBe(original.replace('"Same"', JSON.stringify(value)))
  expect(result).toEqual(catalogs.read('pl', 'ui.save'))
  expect(result.revision).not.toBe(entry.revision)
})
it('rejects a stale revision even when a different entry changed', () => {
  const { revision } = catalogs.read('pl', 'ui.save')
  const external = original.replace('other', 'changed')
  writeFileSync(file, external)
  expect(() => catalogs.save('pl', 'ui.save', 'new', revision)).toThrow(/changed/)
  expect(readFileSync(file, 'utf8')).toBe(external)
})
it.each(['ui', 'ui.missing', 'ui..save', '__proto__.save', 'ui.constructor'])(
  'rejects non-message key %s',
  (key) => {
    expect(() => catalogs.read('pl', key)).toThrow(/key/)
  },
)
it('rejects unconfigured locales and symlinked catalogs', () => {
  symlinkSync(file, join(dir, 'sv.json'))
  expect(() => catalogs.read('../pl', 'ui.save')).toThrow(/locale/)
  expect(() => catalogs.read('sv', 'ui.save')).toThrow(/file/)
})
it.each(['{"ui":', '{"ui":{"save":"a","save":"b"}}'])(
  'rejects malformed or ambiguous catalogs',
  (text) => {
    writeFileSync(file, text)
    expect(() => catalogs.read('pl', 'ui.save')).toThrow(/catalog/)
    expect(readFileSync(file, 'utf8')).toBe(text)
  },
)

describe('catalog exploration', () => {
  beforeEach(() => writeFileSync(join(dir, 'sv.json'), '{"ui":{"save":"","extra":"Hej"}}'))
  it('lists the union of keys and distinguishes an empty string from a missing entry', () => {
    expect(catalogs.list()).toEqual([
      { key: 'ui.extra', values: { sv: 'Hej' } },
      { key: 'ui.other', values: { pl: 'Same' } },
      { key: 'ui.save', values: { pl: 'Same', sv: '' } },
    ])
  })
  it('inserts a nested key without changing sibling text or the other locale', () => {
    const { revision } = catalogs.prepare('pl', 'ui.cart.title')
    catalogs.create('pl', 'ui.cart.title', 'Koszyk', revision)
    expect(catalogs.read('pl', 'ui.cart.title').value).toBe('Koszyk')
    expect(readFileSync(file, 'utf8')).toContain('"save" : "Same", "other":"Same"')
    expect(readFileSync(join(dir, 'sv.json'), 'utf8')).toBe('{"ui":{"save":"","extra":"Hej"}}')
  })
  it('fills only an absent locale and refuses a stale insert', () => {
    const { revision } = catalogs.prepare('pl', 'ui.extra')
    writeFileSync(file, original + ' ')
    expect(() => catalogs.create('pl', 'ui.extra', 'Hej', revision)).toThrow(/changed/)
    catalogs.create('pl', 'ui.extra', 'Cześć', catalogs.prepare('pl', 'ui.extra').revision)
    expect(catalogs.read('pl', 'ui.extra').value).toBe('Cześć')
  })
  it.each([
    'ui',
    'ui.save',
    'ui.save.deep',
    'ui.extra.deep',
    'ui..save',
    'ui.__proto__.x',
    'constructor.foo',
    'a.prototype',
    ' space',
    '',
  ])('prevents conflicting or unsafe creation at %s', (key) => {
    const { revision } = catalogs.read('pl', 'ui.save')
    expect(() => catalogs.create('pl', key, 'New', revision)).toThrow(/key|namespace/)
    expect(readFileSync(file, 'utf8')).toBe(original)
  })
})

it('matches indentation and line endings when inserting a namespace', () => {
  writeFileSync(join(dir, 'sv.json'), '{}')
  const { revision } = catalogs.prepare('pl', 'cart.title')
  catalogs.create('pl', 'cart.title', 'Koszyk', revision)
  expect(readFileSync(file, 'utf8')).toBe(
    original.replace('\r\n}', ',\r\n  "cart": {\r\n    "title": "Koszyk"\r\n  }\r\n}'),
  )
})
it('keeps inline namespaces on a single line with spaces between properties', () => {
  writeFileSync(join(dir, 'sv.json'), '{}')
  const { revision } = catalogs.prepare('pl', 'ui.cart.title')
  catalogs.create('pl', 'ui.cart.title', 'Koszyk', revision)
  expect(readFileSync(file, 'utf8')).toContain('"other":"Same", "cart": { "title": "Koszyk" } }')
})

describe('creating translations together', () => {
  const values = { pl: 'Dostawa', sv: 'Frakt' }
  beforeEach(() => writeFileSync(join(dir, 'sv.json'), '{}'))
  it('prepares all languages without writes and commits the whole key', () => {
    const plan = catalogs.prepareMany('ui.delivery', values)
    expect(readFileSync(file, 'utf8')).toBe(original)
    plan.apply()
    expect(catalogs.list()).toContainEqual({ key: 'ui.delivery', values })
  })
  it('restores earlier catalogs if a later file changes during a save', () => {
    const plan = catalogs.prepareMany('ui.delivery', values)
    writeFileSync(join(dir, 'sv.json'), '{"other":"keep"}')
    expect(() => plan.apply()).toThrow(/changed/)
    expect(readFileSync(file, 'utf8')).toBe(original)
    expect(readFileSync(join(dir, 'sv.json'), 'utf8')).toBe('{"other":"keep"}')
  })
  it('rejects duplicate entries without writing the other locale', () => {
    expect(() => catalogs.prepareMany('ui.save', { sv: 'Spara', pl: 'Zapisz' })).toThrow(
      /already exists/,
    )
    expect(readFileSync(join(dir, 'sv.json'), 'utf8')).toBe('{}')
  })
})
