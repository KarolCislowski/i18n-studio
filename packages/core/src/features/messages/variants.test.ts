import { expect, it } from 'vitest'
import { readVariant } from './index'

it('edits select options while preserving the original ICU source and literal #', () => {
  const source = '{status, select, paid {Paid #1}  other {Unknown}}'
  const model = readVariant(source, 'en')
  expect(model?.kind).toBe('select')
  if (model?.kind !== 'select') throw new Error('Expected a select message')
  expect(model.preview('paid')).toEqual({ selector: 'paid', text: 'Paid #1' })
  expect(model.preview('pending')).toEqual({ selector: 'other', text: 'Unknown' })
  expect(model.edit('paid', 'OK')).toBe(source.replace('Paid #1', 'OK'))
  expect(model.edit('pending', 'Wait')).toBe(source.replace('other {', 'pending {Wait} other {'))
  expect(model.remove('paid')).toBe('{status, select, other {Unknown}}')
  expect(() => model.remove('other')).toThrow()
  expect(() => model.edit('bad name', 'Invalid')).toThrow()
})
it('uses ordinal rules and gives exact numbers precedence', () => {
  const model = readVariant(
    '{rank, selectordinal, =1 {Winner} one {#st} two {#nd} few {#rd} other {#th}}',
    'en',
  )
  expect(model?.kind).toBe('selectordinal')
  if (model?.kind !== 'selectordinal') throw new Error('Expected ordinal forms')
  expect([1, 2, 3, 11, 12, 13, 21, 22, 23].map((n) => model.preview(n).text)).toEqual([
    'Winner',
    '2nd',
    '3rd',
    '11th',
    '12th',
    '13th',
    '21st',
    '22nd',
    '23rd',
  ])
  expect(model.preview(12).selector).toBe('other')
  expect(model.missing).toEqual([])
})
it('suggests ordinal forms by locale', () => {
  const source = '{position, selectordinal, other {#}}'
  expect(readVariant(source, 'sv')?.missing).toEqual(['one'])
  expect(readVariant(source, 'pl')?.missing).toEqual([])
})
it.each([
  '{s, select, other {{name}}}',
  '{s, select, x {Paid}}',
  '{n, selectordinal, offset:1 other {#}}',
  '{s, select, other {<a>Link</a>}}',
])('preserves complex or invalid source: %s', (source) => {
  expect(readVariant(source, 'sv')).toBeNull()
})
it('distinguishes exact zero, fractions and Polish teen exceptions', () => {
  const model = readVariant(
    '{n, plural, =0 {none} one {one} few {few} many {many} other {other}}',
    'pl',
  )!
  if (model.kind !== 'plural') throw Error('Expected cardinal forms')
  expect([0, 1, 2, 4, 5, 12, 14, 22, 24, 25, 1.5].map((n) => model.preview(n).text)).toEqual([
    'none',
    'one',
    'few',
    'few',
    'many',
    'many',
    'many',
    'few',
    'few',
    'many',
    'other',
  ])
})
