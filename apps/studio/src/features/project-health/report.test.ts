import { it, expect } from 'vitest'
import { coverage, sourceGroups } from '../../shared/health'

it('includes direct references, distinguishes blank values and never guesses unused keys', () => {
  const rows = [
    { key: 'one', values: { en: 'One', pl: '  ' } },
    { key: 'two', values: { pl: 'Dwa' } },
  ]
  const report = coverage(
    rows,
    ['en', 'pl'],
    [
      { key: 'one', status: 'uncertain' },
      { key: 'two', status: 'unused' },
      { key: 'three', status: 'used' },
    ],
  )
  expect(
    report.languages.map((l) => [l.locale, l.filled, l.total, l.missing.map((r) => r.key)]),
  ).toEqual([
    ['en', 1, 3, ['three', 'two']],
    ['pl', 1, 3, ['one', 'three']],
  ])
  expect(report.unused.map((row) => row.key)).toEqual(['two'])
  expect(coverage([], ['en']).languages[0]).toMatchObject({ filled: 0, total: 0 })
})
it('counts active occurrences, exact repeated JSX phrases and exclusions independently', () => {
  const items = ['Send', 'Send', 'Send', 'send', 'Send'].map((text, i) => ({
    text,
    excluded: i === 1,
    role: i === 4 ? undefined : 'Button',
  }))
  const groups = sourceGroups(items)
  expect(groups.hardcoded).toHaveLength(4)
  expect(groups.excluded).toEqual([items[1]])
  expect(groups.repeated).toEqual([['Send', [items[0], items[2]]]])
})

it('counts invalid syntax and mismatches once per affected translation using the first valid reference', () => {
  const report = coverage(
    [
      {
        key: 'cta',
        values: { sv: '{broken', pl: '{name} {price, number}', en: '{price} {extra}' },
      },
      { key: 'blank', values: { en: '  ' } },
    ],
    ['sv', 'pl', 'en'],
  )
  const [sv, pl, en] = report.languages
  expect(sv?.icu).toMatchObject([{ row: { key: 'cta' }, problems: ['Invalid ICU syntax'] }])
  expect(pl?.mismatches).toEqual([])
  expect(en?.icu).toEqual([])
  expect(en?.mismatches).toMatchObject([
    {
      row: { key: 'cta' },
      reference: 'pl',
      problems: [
        'Missing variable: name',
        'Variable price: expected number, found text',
        'Extra variable: extra',
      ],
    },
  ])
})
