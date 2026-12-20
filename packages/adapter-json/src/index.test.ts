import {
  linkSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, afterEach, beforeEach, expect, it } from 'vitest'
import { catalogImport, jsonCatalogs } from './index'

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

describe('feature catalogs', () => {
  let feature: string
  beforeEach(() => {
    feature = join(dir, 'cart')
    mkdirSync(feature)
    writeFileSync(join(dir, 'sv.json'), '{}')
    writeFileSync(join(feature, 'pl.json'), '{"title":"Koszyk"}')
    writeFileSync(join(feature, 'sv.json'), '{}')
    catalogs = jsonCatalogs(dir, ['pl', 'sv'], { cart: feature })
  })
  it('lists full keys and routes reads, updates and multilingual creation to the owner', () => {
    expect(catalogs.list()[0]).toEqual({ key: 'cart.title', values: { pl: 'Koszyk' } })
    const { revision } = catalogs.read('pl', 'cart.title')
    catalogs.save('pl', 'cart.title', 'Twój koszyk', revision)
    expect(() => catalogs.save('pl', 'cart.title', 'Koszyk', revision)).toThrow(/changed/)
    catalogs.prepareMany('cart.item.name', { pl: 'Produkt', sv: 'Produkt' }).apply()
    const { revision: draft } = catalogs.prepare('sv', 'cart.title')
    catalogs.create('sv', 'cart.title', 'Varukorg', draft)
    expect(JSON.parse(readFileSync(join(feature, 'pl.json'), 'utf8'))).toEqual({
      title: 'Twój koszyk',
      item: { name: 'Produkt' },
    })
    expect(catalogs.read('sv', 'cart.title').value).toBe('Varukorg')
    expect(readFileSync(file, 'utf8')).toBe(original)
    expect(catalogs.read('pl', 'ui.save').value).toBe('Same')
    expect(() => catalogs.prepare('sv', 'cart')).toThrow(/namespace/)
  })
  it('checks shared ownership across languages again before applying a batch', () => {
    const plan = catalogs.prepareMany('cart.extra', { pl: 'Dodaj' })
    writeFileSync(join(dir, 'sv.json'), '{"cart":{}}')
    expect(() => plan.apply()).toThrow(/cart/)
    expect(() => catalogs.list()).toThrow(/cart/)
    expect(readFileSync(join(feature, 'pl.json'), 'utf8')).toBe('{"title":"Koszyk"}')
  })
  it('rejects a catalog file owned by two features', () => {
    const shop = join(dir, 'shop')
    mkdirSync(shop)
    linkSync(join(feature, 'pl.json'), join(shop, 'pl.json'))
    expect(() => jsonCatalogs(dir, ['pl'], { cart: feature, shop }).list()).toThrow(/file/)
  })
  it('refuses reused directories and linked feature directories', () => {
    expect(() => jsonCatalogs(dir, ['pl'], { cart: feature, shop: feature }).list()).toThrow()
    symlinkSync(feature, join(dir, 'shop'))
    expect(() => jsonCatalogs(dir, ['pl'], { shop: join(dir, 'shop') }).list()).toThrow()
  })
})

it('previews exact bytes and keeps compact catalog insertions compact', () => {
  writeFileSync(file, '{"one":"1"}\r\n')
  const store = jsonCatalogs(dir, ['pl'])
  const plan = store.prepareMany('two.a', { pl: '2' })
  expect(plan.files).toEqual([
    { file, from: '{"one":"1"}\r\n', to: '{"one":"1","two":{"a":"2"}}\r\n' },
  ])
  plan.apply()
  const edit = store.prepareWrite('pl', 'one', '3', store.read('pl', 'one').revision, false)
  expect(edit.files[0]?.from).toBe(readFileSync(file, 'utf8'))
  edit.apply()
  expect(edit.files[0]?.to).toBe(readFileSync(file, 'utf8'))
})
it('makes every new locale available before updating a component and rolls back a failed source update', () => {
  writeFileSync(join(dir, 'sv.json'), '{}')
  const plan = catalogs.prepareMany('nav.home', { pl: 'Dom', sv: 'Hem' })
  expect(() =>
    plan.apply(() => {
      expect(catalogs.read('pl', 'nav.home').value).toBe('Dom')
      expect(catalogs.read('sv', 'nav.home').value).toBe('Hem')
      throw Error('Source changed')
    }),
  ).toThrow('Source changed')
  expect(readFileSync(file, 'utf8')).toBe(original)
  expect(readFileSync(join(dir, 'sv.json'), 'utf8')).toBe('{}')
})
it('looks up an optional source in owned catalogs without masking file errors', () => {
  const feature = join(dir, 'shop')
  mkdirSync(feature)
  writeFileSync(join(feature, 'pl.json'), '{"title":"Sklep"}')
  const storage = jsonCatalogs(dir, ['pl'], { shop: feature })
  expect(storage.lookup('pl', 'shop.title')).toBe('Sklep')
  expect(storage.lookup('pl', 'ui.save')).toBe('Same')
  expect(storage.lookup('pl', 'shop.none')).toBeUndefined()
  writeFileSync(join(feature, 'pl.json'), '{')
  expect(() => storage.lookup('pl', 'shop.title')).toThrow()
})
it('previews grouped imports for shared and feature catalogs without changing disk', () => {
  const feature = join(dir, 'shop')
  mkdirSync(feature)
  writeFileSync(join(feature, 'pl.json'), '{}')
  const edits = catalogImport(dir, 'pl', { shop: feature }, [
    ['shop.nav.home', 'Start'],
    ['ui.save', 'Zapisz'],
  ])
  expect(edits.map((e) => JSON.parse(e.to))).toEqual([
    { nav: { home: 'Start' } },
    { ui: { save: 'Zapisz', other: 'Same' } },
  ])
  expect(edits[1]?.to).toContain('\r\n')
  expect(readFileSync(file, 'utf8')).toBe(original)
  for (const key of ['shop', 'ui.save.more', 'ui', '__proto__.polluted', 'a..b'])
    expect(() => catalogImport(dir, 'pl', { shop: feature }, [[key, 'Bad']])).toThrow()
})
it('preserves unrelated catalog bytes while replacing and inserting nested siblings', () => {
  const changes = catalogImport(dir, 'pl', {}, [
    ['ui.save', 'Zapisz'],
    ['ui.action.new', 'Nowy'],
    ['ui.action.old', 'Stary'],
    ['cart.pay', 'Kup'],
  ])
  const text = changes[0]!.to
  expect(text).toContain('"ui": { "save" : "Zapisz", "other":"Same"')
  expect(JSON.parse(text)).toEqual({
    ui: { save: 'Zapisz', other: 'Same', action: { new: 'Nowy', old: 'Stary' } },
    cart: { pay: 'Kup' },
  })
})
