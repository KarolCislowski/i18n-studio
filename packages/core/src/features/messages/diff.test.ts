import { expect, it } from 'vitest'
import { diffMessage, type DiffPart } from './diff'

function changes(before: string, after: string) {
  const result = diffMessage(before, after, 'pl')
  function changed(parts: DiffPart[], source: string) {
    expect(parts.map((part) => part.text).join('')).toBe(source)
    return parts.filter((part) => part.changed).map((part) => part.text)
  }
  return [changed(result.before, before), changed(result.after, after)]
}
it('isolates word replacements and keeps distant punctuation and emoji intact', () => {
  expect(changes('Zmień mój adres 🏡!', 'Zmień nasz adres 🏢!')).toEqual([
    ['mój', '🏡'],
    ['nasz', '🏢'],
  ])
  expect(changes('a b', 'a  b')).toEqual([[' '], ['  ']])
  expect(changes('', 'Hello')).toEqual([[], ['Hello']])
  expect(changes('Done', 'Done')).toEqual([[], []])
})
it('matches nested plural and select branches by name despite different order', () => {
  const before = '{role, select, user {{n, plural, one {# kot} other {# koty}}} other {kot}}'
  const after = '{role, select, other {kot} user {{n, plural, other {# psy} one {# kot}}}}'
  expect(changes(before, after)).toEqual([['koty'], ['psy']])
  expect(changes(before, after.replace('psy', 'koty'))).toEqual([[], []])
})
it('marks added and removed ordinal branches as units', () => {
  expect(
    changes(
      '{n, selectordinal, one {#st} other {#th}}',
      '{n, selectordinal, two {#nd} other {#th}}',
    ),
  ).toEqual([['one {#st}'], ['two {#nd}']])
})
it('distinguishes repeated arguments and preserves quoted ICU and markup', () => {
  const first = '{n, plural, one {A} other {B}}'
  const second = "<b>{n, plural, one {A} other {B}}</b> '{ok}'"
  expect(changes(first + second, first + second.replace('A', 'C'))).toEqual([['A'], ['C']])
  expect(changes('Hi {broken', 'Hi {fixed')).toEqual([['broken'], ['fixed']])
})
it('keeps large comparisons bounded and preserves a shared prefix and suffix', () => {
  expect(
    changes('start ' + 'a '.repeat(4000) + 'end', 'start ' + 'b '.repeat(4000) + 'end'),
  ).toEqual([['a '.repeat(4000).trim()], ['b '.repeat(4000).trim()]])
})
it('compares both sources as plain text if either ICU message is malformed', () => {
  const source = '{n, plural, one {one} other {many}}'
  expect(changes(source, source.slice(0, -1))).toEqual([['}'], []])
})
it('keeps existing options aligned when a different argument is inserted first', () => {
  const source = '{n, plural, one {one} other {many}}'
  const prefix = '{role, select, other {guest}} '
  const [removed] = changes(source, prefix + source)
  expect(removed).toEqual([])
})
