import { expect, it } from 'vitest'
import { languageOptions, coverage } from './languages'

it('matches native names, English names and canonical regional codes without duplicates', () => {
  const codes = (query: string) => languageOptions(query, ['en', 'de']).map((item) => item.code)
  expect(codes('Deutsch')).toContain('de-AT')
  expect(codes('German')).toContain('de-CH')
  expect(codes('DE-at')).toEqual(['de-AT'])
  expect(codes('de')).not.toContain('de')
  expect(codes('pt-ao')).toEqual(['pt-AO'])
  expect(codes('en')).not.toContain('en')
  expect(codes('zz-ZZ')).toEqual([])
  expect(codes('../bad')).toEqual([])
  expect(codes('profile')).toEqual([])
})
it('counts nonblank catalog translations, leaving coverage undefined for empty catalogs', () => {
  expect(coverage([], 'pl')).toEqual({ count: 0, total: 0, percent: null })
  expect(
    coverage([{ values: { pl: 'Tak' } }, { values: { pl: '  ' } }, { values: {} }], 'pl'),
  ).toEqual({ count: 1, total: 3, percent: 33 })
})
