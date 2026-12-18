import { expect, it } from 'vitest'
import { readPlural } from './index'

const polish =
  '{count, plural, =0 {Brak produktów} one {# produkt} few {# produkty} many {# produktów} other {# produktu}}'
it.each([
  [0, '=0', 'Brak produktów'],
  [1, 'one', '1 produkt'],
  [2, 'few', '2 produkty'],
  [5, 'many', '5 produktów'],
  [12, 'many', '12 produktów'],
  [22, 'few', '22 produkty'],
  [1.5, 'other', '1,5 produktu'],
] as const)('previews the selected Polish form for %s', (count, selector, text) => {
  expect(readPlural(polish, 'pl')?.preview(count)).toEqual({ selector, text })
})
it('uses locale categories and falls back to other for an absent branch', () => {
  const source = '{n, plural, one {# item} other {# items}}'
  expect(readPlural(source, 'sv')?.missing).toEqual([])
  const model = readPlural(source, 'pl')
  expect(model?.argument).toBe('n')
  expect(model?.missing).toEqual(['few', 'many'])
  expect(model?.preview(2)).toEqual({ selector: 'other', text: '2 items' })
  expect(model?.edit('few', '# produkty')).toBe(
    '{n, plural, one {# item} few {# produkty} other {# items}}',
  )
})
it('edits one branch without normalizing other options or quoted ICU', () => {
  const source = "{n, plural,\n  =0 {None} one {'#' item}  other {# items}\n}"
  const model = readPlural(source, 'en')
  expect(model?.preview(1)).toEqual({ selector: 'one', text: '# item' })
  expect(model?.edit('other', '# books')).toBe(source.replace('# items', '# books'))
  expect(model?.edit('=2', 'A pair')).toBe(source.replace('other {', '=2 {A pair} other {'))
})
it.each([
  'Hello {name}',
  '{bad',
  '{n, selectordinal, other {#}}',
  '{n, plural, offset:1 other {#}}',
  '{n, plural, other {{name}}}',
  '{n, plural, other {<b>#</b>}}',
  'Prefix {n, plural, other {#}}',
])('keeps unsupported syntax in source mode: %s', (source) => {
  expect(readPlural(source, 'en')).toBeNull()
})
it('removes only the selected branch and protects the default', () => {
  const model = readPlural('{n, plural, =0 {None} one {# book} other {# books}}', 'en')
  expect(model?.remove('=0')).toBe('{n, plural, one {# book} other {# books}}')
  expect(() => model?.remove('other')).toThrow()
})

it('previews a preserved formatted count with a localized sample and edits the original token', () => {
  const source = '{count, plural, one {{formattedCount} job} other {{formattedCount} jobs}}'
  const message = readPlural(source, 'en')
  expect(message?.preview(25000).text).toBe('25,000 jobs')
  expect(message?.edit('one', '{formattedCount} role')).toBe(source.replace(' job}', ' role}'))
})
