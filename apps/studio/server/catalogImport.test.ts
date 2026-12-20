import { it, expect, afterEach } from 'vitest'
import { mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileReviews } from './refactoring/reviews'
import { importSession } from './catalogImport'
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function setup() {
  const root = mkdtempSync(join(tmpdir(), 'studio-import-'))
  roots.push(root)
  const dir = join(root, 'messages')
  mkdirSync(dir)
  const file = join(dir, 'pl.json')
  const source = join(dir, 'en.json')
  writeFileSync(source, '{"user":"Hi {name}","shop":{"pay":"Pay"}}')
  const original = '{"shop":{"pay":"Płać","cart":"  "}}'
  writeFileSync(file, original)
  const reviews = fileReviews(root, join(root, 'state'))
  const session = importSession(root, dir, ['en', 'pl'], {}, {}, reviews)
  return { session, file, source, original, reviews }
}
const input = {
  locale: 'pl',
  namespace: 'shop',
  missingOnly: true,
  entries: [
    ['shop.pay', 'Zapłać'],
    ['shop.cart', 'Koszyk'],
    ['shop.new', 'Nowy'],
    ['shop.blank', ' '],
    ['outside', 'Poza'],
  ],
}
it('reviews only missing translations within a namespace, writes once and supports undo', async () => {
  const { session, file, original, reviews } = setup()
  const preview = session.review(input)
  expect(preview.changes.map((c) => c.key)).toEqual(['shop.cart', 'shop.new'])
  expect(readFileSync(file, 'utf8')).toBe(original)
  session.apply({ token: preview.token, keys: ['shop.cart', 'shop.new'] })
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({
    shop: { pay: 'Płać', cart: 'Koszyk', new: 'Nowy' },
  })
  const [batch] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  await reviews.query({ ...batch, action: 'undo' })
  expect(readFileSync(file, 'utf8')).toBe(original)
})
it('previews conflicts and applies only reviewed choices to an unchanged catalog', () => {
  const { session, file, original, source } = setup()
  const preview = session.review({ ...input, missingOnly: false })
  expect(preview.changes[0]).toMatchObject({ key: 'shop.pay', before: 'Płać', after: 'Zapłać' })
  expect(() => session.apply({ token: preview.token, keys: ['outside'] })).toThrow()
  const second = session.review({ ...input, missingOnly: false })
  writeFileSync(source, '{}')
  expect(() => session.apply({ token: second.token, keys: ['shop.pay'] })).toThrow(/changed/i)
  expect(readFileSync(file, 'utf8')).toBe(original)
  const final = session.review({ ...input, missingOnly: false })
  session.apply({ token: final.token, keys: ['shop.pay'] })
  expect(JSON.parse(readFileSync(file, 'utf8')).shop).toEqual({ pay: 'Zapłać', cart: '  ' })
  expect(() => session.apply({ token: final.token, keys: ['shop.pay'] })).toThrow()
})
it('imports into an empty catalog and rejects invalid ICU, variable drift and duplicates', () => {
  const { session, file } = setup()
  writeFileSync(file, '{}')
  for (const entries of [
    [['a', '{bad']],
    [['user', 'Cześć {who}']],
    [
      ['a', '1'],
      ['a', '2'],
    ],
    [
      ['a', '1'],
      ['a.b', '2'],
    ],
    [['__proto__.x', 'x']],
  ])
    expect(() => session.review({ ...input, namespace: '', entries })).toThrow()
  expect(readFileSync(file, 'utf8')).toBe('{}')
  const { token } = session.review({ ...input, namespace: '', entries: [['user', 'Cześć {name}']] })
  session.apply({ token, keys: ['user'] })
  expect(JSON.parse(readFileSync(file, 'utf8'))).toEqual({ user: 'Cześć {name}' })
})
it('rejects invalid tag substitutions, unsupported locales and excessive keys before applying', () => {
  const { session, file, source, original } = setup()
  writeFileSync(source, '{"user":"<strong>Hello</strong>"}')
  for (const entries of [[['user', '<a>Cześć</a>']], [['a.'.repeat(33) + 'title', 'test']]])
    expect(() => session.review({ ...input, entries, namespace: '' })).toThrow()
  expect(() => session.review({ ...input, locale: 'fr' })).toThrow()
  expect(readFileSync(file, 'utf8')).toBe(original)
})
