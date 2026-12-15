import { expect, it } from 'vitest'
import { diagnose } from '../../index'

const check = (values: Record<string, string>) => diagnose(values, ['sv', 'pl'])
it('reports missing, empty and invalid translations without comparing them', () => {
  expect(
    diagnose({ sv: '  ', pl: '{invalid', de: 'Hey {name}' }, ['sv', 'pl', 'en', 'de']),
  ).toEqual([
    { locale: 'sv', problems: ['Empty translation'] },
    { locale: 'pl', problems: ['Invalid ICU syntax'] },
    { locale: 'en', problems: ['Missing translation'] },
  ])
})
it('uses the first valid configured locale as reference even when it is not first in the data', () => {
  expect(diagnose({ pl: '{n} {extra}', sv: '{name} {n, number}' }, ['en', 'sv', 'pl'])).toEqual([
    { locale: 'en', problems: ['Missing translation'] },
    {
      locale: 'pl',
      reference: 'sv',
      problems: [
        'Missing variable: name',
        'Variable n: expected number, found text',
        'Extra variable: extra',
      ],
    },
  ])
})
it('compares nested select options, arguments and rich text tags', () => {
  expect(
    check({
      sv: '{state, select, paid {<link>{when, date}</link>} other {Later}}',
      pl: '{state, select, pending {<b>{when, time}</b>} other {Potem}}',
    }),
  ).toEqual([
    {
      locale: 'pl',
      reference: 'sv',
      problems: expect.arrayContaining([
        'Missing option for state: paid',
        'Extra option for state: pending',
        'Missing tag: link',
        'Extra tag: b',
        'Variable when: expected date, found time',
      ]),
    },
  ])
})
it('allows different plural categories, number formatting, order, repeated arguments and escaped literals', () => {
  expect(
    check({
      sv: "'{unused}' {name} {n, plural, one {#} other {#}} {amount, number}",
      pl: '{amount, number, integer} {n, plural, few {#} many {#} other {#}} {name} {name}',
    }),
  ).toEqual([])
})
it('distinguishes ordinal from cardinal and finds arguments in plural branches', () => {
  expect(
    check({ sv: '{n, plural, other {{name}}}', pl: '{n, selectordinal, other {#}}' })[0]?.problems,
  ).toEqual(['Variable n: expected plural, found ordinal', 'Missing variable: name'])
})
