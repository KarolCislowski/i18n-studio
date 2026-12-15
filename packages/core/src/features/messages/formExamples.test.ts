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
