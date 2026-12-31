import {
  readdirSync,
  renameSync,
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  rmSync,
  symlinkSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, it, expect, vi } from 'vitest'
import { setupChanges } from './changes'

let root: string
let session: ReturnType<typeof setupChanges>
const path = 'locales/pl/cart.json'
const source =
  '{\r\n "cart.title":"Flat", "cart": { "title" : "Koszyk" }, "item_female_one":"{{count}} rzecz", "item_female_few":"{{count}} rzeczy", "item_female_many":"{{count}} rzeczy", "meta":42\r\n}\r\n'
function put(file: string, text: string) {
  writeFileSync(join(root, file), text)
}
function read() {
  return readFileSync(join(root, path), 'utf8')
}
function open() {
  const mapping = session.existing().i18next!.mapping
  return session.resource({ action: 'open', mapping, path })
}
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'native-catalog-'))
  mkdirSync(join(root, 'locales/pl'), { recursive: true })
  put(
    'package.json',
    JSON.stringify({
      dependencies: {
        react: '19',
        'react-dom': '19',
        vite: '8',
        i18next: '25',
        'react-i18next': '15',
      },
    }),
  )
  put('i18n.ts', "import i from 'i18next';i.init({keySeparator:'/',nsSeparator:'|'})")
  put(path, source)
  session = setupChanges(root, join(root, 'state'))
})
afterEach(() => rmSync(root, { recursive: true, force: true }))

it('round trips exact string leaves and context plurals with one byte-preserving undo', () => {
  const { revision, entries } = open()
  expect(entries.map((entry) => entry.segments)).toEqual([
    ['cart.title'],
    ['cart', 'title'],
    ['item_female_one'],
    ['item_female_few'],
    ['item_female_many'],
  ])
  const saved = session.resource({
    action: 'save',
    revision,
    edits: [
      { index: 1, value: 'Torba' },
      { index: 3, value: '{{count}} sztuki' },
    ],
  })
  expect(read()).toBe(source.replace('Koszyk', 'Torba').replace('rzeczy', 'sztuki'))
  expect(() => session.resource({ action: 'undo', revision })).toThrow()
  session.resource({ action: 'undo', revision: saved.revision })
  expect(read()).toBe(source)
})
it.each([
  ['sv', 'Hej {{name}}', 'Välkommen {{name}}'],
  ['en', 'Hi {{name}}', 'Hello {{name}}'],
])('edits flat %s resources with disabled separators', (locale, old, value) => {
  put('i18n.ts', "import i from 'i18next';i.init({keySeparator:false,nsSeparator:false})")
  const file = 'locales/' + locale + '.json'
  put(file, JSON.stringify({ 'home:title.welcome': old }))
  const mapping = session.existing().i18next!.mapping
  const { revision } = session.resource({ action: 'open', mapping, path: file })
  session.resource({ action: 'save', revision, edits: [{ index: 0, value }] })
  expect(readFileSync(join(root, file), 'utf8')).toBe(
    JSON.stringify({ 'home:title.welcome': value }),
  )
})
it('rejects invalid batches before changing anything', () => {
  const { revision } = open()
  for (const edit of [
    { index: 3, value: '{{wrong}}' },
    { index: 2, value: '{{count}' },
    { index: 12, value: 'x' },
    { index: 0, value: 'again' },
  ]) {
    expect(() =>
      session.resource({ action: 'save', revision, edits: [{ index: 0, value: 'New' }, edit] }),
    ).toThrow()
    expect(read()).toBe(source)
  }
})
it.each(['source', 'runtime', 'mapping', 'link', 'rescan'])(
  'rejects a stale %s before saving',
  (kind) => {
    const { revision } = open()
    if (kind === 'source') put(path, '{}')
    if (kind === 'runtime') put('package.json', '{}')
    if (kind === 'mapping') put('i18n.ts', "import i from 'i18next';i.init({keySeparator:false})")
    if (kind === 'link') {
      rmSync(join(root, path))
      put('other.json', source)
      symlinkSync(join(root, 'other.json'), join(root, path))
    }
    if (kind === 'rescan') session.existing()
    expect(() =>
      session.resource({ action: 'save', revision, edits: [{ index: 0, value: 'New' }] }),
    ).toThrow()
    expect(read()).toBe(kind === 'source' ? '{}' : source)
  },
)
it('protects edits made after saving', () => {
  const { revision } = open()
  const saved = session.resource({ action: 'save', revision, edits: [{ index: 0, value: 'New' }] })
  put(path, '{}')
  expect(() => session.resource({ action: 'undo', revision: saved.revision })).toThrow()
  expect(read()).toBe('{}')
})
it('rejects unlisted files and duplicate keys', () => {
  const mapping = session.existing().i18next!.mapping
  expect(() => session.resource({ action: 'open', mapping, path: 'package.json' })).toThrow()
  put(path, '{"title":"one","title":"two"}')
  expect(() => open()).toThrow()
})

it('bounds expanded paths before sending nested translations to the browser', () => {
  put(
    path,
    JSON.stringify({
      ['k'.repeat(100000)]: Object.fromEntries(
        Array.from({ length: 500 }, (_, index) => [index, 'hello']),
      ),
    }),
  )
  expect(() => open()).toThrow(/limits/)
})
it('keeps formatted variables and escaping flags when changing the order', () => {
  put(path, '{"title":"{{- name}} {{count, number}}"}')
  const { revision } = open()
  const save = (value: string) =>
    session.resource({ action: 'save', revision, edits: [{ index: 0, value }] })
  expect(() => save('{{name}} {{count, number}}')).toThrow(/placeholders/)
  save('{{count, number}} for {{- name}}')
  expect(read()).toBe('{"title":"{{count, number}} for {{- name}}"}')
})

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  return { ...fs, renameSync: vi.fn(fs.renameSync) }
})
it('removes temporary files after a failed replacement and allows retrying the same draft', () => {
  const { revision } = open()
  const save = () =>
    session.resource({
      action: 'save',
      revision,
      edits: [
        { index: 0, value: 'New' },
        { index: 1, value: 'Torba' },
      ],
    })
  vi.mocked(renameSync).mockImplementationOnce(() => {
    throw Error('Write failed')
  })
  expect(save).toThrow(/Cannot write/)
  expect(read()).toBe(source)
  expect(readdirSync(join(root, 'locales/pl'))).toEqual(['cart.json'])
  save()
  expect(read()).toBe(source.replace('Flat', 'New').replace('Koszyk', 'Torba'))
})
