import { mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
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
