import { batchJournal } from '../refactoring/journal'
import { afterEach, beforeEach, it, expect } from 'vitest'
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  existsSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { mediaFiles, parseMarkets } from '../../src/features/media'
import { mediaUpgrade, helperCheck } from './upgrade'
let root: string
const folder = 'messages/media'
const path = (file: string) => join(root, folder, file)
const write = (file: string, text: string) => writeFileSync(path(file), text)
const read = (file: string) => readFileSync(path(file), 'utf8')
const tool = () => mediaUpgrade(root, folder, join(root, 'state'))
const legacy = (file: string) =>
  readFileSync(
    resolve(import.meta.dirname, '../../../../tests/fixtures/media-1.4', file + '.txt'),
    'utf8',
  )
const names = ['client.ts', 'server.ts', 'resolveMedia.ts'] as const
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'studio-markets-'))
  mkdirSync(join(root, folder), { recursive: true })
  for (const file of names) write(file, legacy(file))
  write('manifest.json', '{"a":{"type":"image","shared":"/x"}}')
  write('fallbacks.json', '{"de":"en"}')
})
afterEach(() => rmSync(root, { recursive: true, force: true }))
it('previews an exact 1.4 upgrade, preserves data, and supports undo across sessions', () => {
  const original = read('manifest.json')
  expect(helperCheck(root, folder)).not.toThrow()
  const plan = tool().preview('upgrade')
  expect(plan.changes).toHaveLength(4)
  expect(existsSync(path('markets.json'))).toBe(false)
  tool().apply('upgrade', plan.revision)
  expect(helperCheck(root, folder)).not.toThrow()
  expect(read('markets.json')).toBe('[]\n')
  expect(tool().preview('upgrade').changes).toEqual([])
  expect(read('manifest.json')).toBe(original)
  expect(read('fallbacks.json')).toBe('{"de":"en"}')
  for (const file of names) expect(read(file)).toBe(mediaFiles()[file])
  const undo = tool().preview('undo')
  write('markets.json', '[{"id":"se","name":"Sweden"}]')
  expect(() => tool().apply('undo', undo.revision)).toThrow()
  write('markets.json', '[]\n')
  tool().apply('undo', undo.revision)
  expect(existsSync(path('markets.json'))).toBe(false)
  for (const file of names) expect(read(file)).toBe(legacy(file))
})
it('blocks custom files, stale inputs, unexpected markets and symlinks', () => {
  const plan = tool().preview('upgrade')
  write('manifest.json', '{}')
  expect(() => tool().apply('upgrade', plan.revision)).toThrow(/changed/i)
  write('markets.json', '[]')
  expect(() => tool().preview('upgrade')).toThrow()
  rmSync(path('markets.json'))
  write('client.ts', 'custom')
  expect(() => tool().preview('upgrade')).toThrow(/custom/i)
  expect(read('client.ts')).toBe('custom')
  rmSync(path('client.ts'))
  symlinkSync(path('server.ts'), path('client.ts'))
  expect(() => tool().preview('upgrade')).toThrow()
})
it('rejects undo if market overrides would be stranded', () => {
  tool().apply('upgrade', tool().preview('upgrade').revision)
  write('manifest.json', '{"a":{"type":"image","shared":"/x","markets":{"se":{"shared":"/y"}}}}')
  expect(() => tool().preview('undo')).toThrow(/market/i)
})
it('accepts a project list with distinct IDs and readable names', () => {
  const list = [
    { id: 'se', name: 'Sverige' },
    { id: 'pl', name: 'Polska' },
  ]
  expect(parseMarkets(list)).toEqual(list)
  expect(parseMarkets([])).toEqual([])
  for (const invalid of [
    {},
    [null],
    [...list, list[0]],
    [{ id: 'SE', name: 'A' }],
    [{ id: 'se', name: '  ' }],
    [{ id: 'se', name: 'A\nB' }],
    [{ id: 'se', name: 'A', url: '/x' }],
  ])
    expect(() => parseMarkets(invalid)).toThrow(/market/i)
})
it('recovers only interrupted writes and preserves subsequent user changes', () => {
  const { changes } = tool().preview('upgrade')
  const journal = batchJournal(root, join(root, 'state'))
  expect(() =>
    journal.run('Media upgrade', changes, () => {
      write('client.ts', mediaFiles()['client.ts'])
      throw Error('Interrupted')
    }),
  ).toThrow()
  expect(() => tool().preview('upgrade')).toThrow(/recover/i)
  const plan = tool().preview('recover')
  expect(plan.changes.map((file) => file.path)).toEqual([folder + '/client.ts'])
  write('client.ts', 'local')
  expect(() => tool().apply('recover', plan.revision)).toThrow(/blocked/i)
  expect(read('client.ts')).toBe('local')
  write('client.ts', mediaFiles()['client.ts'])
  tool().apply('recover', plan.revision)
  expect(read('client.ts')).toBe(legacy('client.ts'))
  expect(tool().preview('upgrade').changes).toHaveLength(4)
})
