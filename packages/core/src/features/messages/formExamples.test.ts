import { expect, it } from 'vitest'
import { formExamples } from './formExamples'

it('shows every saved Polish selector including a fraction and an exact zero', () => {
  const source =
    '{n, plural, =0 {Brak książek} one {# książka} few {# książki} many {# książek} other {# książki}}'
  expect(formExamples(source, 'pl')).toEqual([
    { selector: '=0', sample: 0, text: 'Brak książek' },
    { selector: 'one', sample: 1, text: '1 książka' },
    { selector: 'few', sample: 2, text: '2 książki' },
    { selector: 'many', sample: 5, text: '5 książek' },
    { selector: 'other', sample: 1.5, text: '1,5 książki' },
  ])
})
it('skips numbers captured by exact selectors and does not invent an unreachable example', () => {
  const source = '{n, plural, =1 {Single} one {# item} =2 {Pair} other {# items}}'
  expect(formExamples(source, 'en')).toEqual([
    { selector: '=1', sample: 1, text: 'Single' },
    { selector: 'one', sample: null, text: null },
    { selector: '=2', sample: 2, text: 'Pair' },
    { selector: 'other', sample: 5, text: '5 items' },
  ])
})
it('uses ordinal rules and formats numbers after applying the offset', () => {
  const source = '{n, selectordinal, offset:1 one {#st} two {#nd} few {#rd} other {#th}}'
  expect(formExamples(source, 'en').map((row) => [row.sample, row.text])).toEqual([
    [2, '1st'],
    [3, '2nd'],
    [4, '3rd'],
    [6, '5th'],
  ])
})
it('visits nested options and keeps empty messages distinct from unsupported renderers', () => {
  const source =
    '{role, select, user {{n, plural, one {# book} other {# books}}} admin {<b>Admin</b>} other {}}'
  expect(formExamples(source, 'en')).toEqual([
    { selector: 'user / one', sample: 1, text: '1 book' },
    { selector: 'user / other', sample: 2, text: '2 books' },
    { selector: 'admin', sample: 'admin', text: null },
    { selector: 'other', sample: 'other', text: '' },
  ])
  expect(formExamples('Plain', 'en')).toEqual([])
  expect(formExamples('{broken', 'en')).toEqual([])
})

it('shows missing Polish categories with their own counts and copies only the fallback source', () => {
  const source = '{n, plural, =2 {Para} one {# sztuka} other {# sztuki}}'
  const rows = formExamples(source, 'pl')
  expect(rows.map((row) => [row.selector, row.text])).toEqual([
    ['=2', 'Para'],
    ['one', '1 sztuka'],
    ['other', '1,5 sztuki'],
    ['few', '3 sztuki'],
    ['many', '5 sztuki'],
  ])
  expect(rows.find((row) => row.selector === 'few')?.addForm?.()).toBe(
    '{n, plural, =2 {Para} one {# sztuka} few {# sztuki} other {# sztuki}}',
  )
  expect(rows.find((row) => row.selector === 'other')?.addForm).toBeUndefined()
})

it('adds an ordinal inside the selected branch without changing offsets or sibling text', () => {
  const source =
    '{role, select, user {{rank, selectordinal, offset:1 other {# places}}} other {Guest}}'
  const row = formExamples(source, 'en').find((row) => row.selector === 'user / two')
  expect(row?.sample).toBe(3)
  expect(row?.text).toBe('2 places')
  expect(row?.addForm?.()).toBe(
    source.replace('other {# places}', 'two {# places} other {# places}'),
  )
})
