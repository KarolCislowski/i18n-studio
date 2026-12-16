import { it, expect } from 'vitest'
import { urlPlan, type UrlDraft } from './urlDraft'
const draft: UrlDraft = {
  prefix: 'domain',
  basePath: '/portal',
  domains: { pl: 'SHOP.PL', en: 'shop.example', sv: 'shop.se' },
  segments: [{ source: 'shop', values: { pl: 'sklep', en: '', sv: 'butik' } }],
}
it('exports settings for active languages only and drops inactive domains', () => {
  expect(urlPlan(draft, ['en', 'pl'])).toEqual({
    error: '',
    options: {
      prefix: 'domain',
      basePath: '/portal',
      domains: { en: 'shop.example', pl: 'shop.pl' },
      slugs: { pl: { shop: 'sklep' } },
    },
  })
  expect(urlPlan({ ...draft, prefix: 'always' }, ['pl']).options).not.toHaveProperty('domains')
})
it.each([
  '',
  'https://shop.example',
  'shop.pl',
  'shop.pl:3000',
  'shop.example/path',
  'user@shop.example',
  'shop..example',
  '127.0.0.1',
])('rejects invalid or repeated hosts %s', (en) => {
  expect(urlPlan({ ...draft, domains: { ...draft.domains, en } }, ['en', 'pl']).error).toContain(
    'unique domain',
  )
})
it('rejects duplicate source segments and parameter edits', () => {
  expect(
    urlPlan({ ...draft, segments: [...draft.segments, ...draft.segments] }, ['pl']).error,
  ).toContain('unique')
  expect(
    urlPlan({ ...draft, segments: [{ source: 'shop', values: { pl: '[id]' } }] }, ['pl']).error,
  ).toContain('translated segment')
})

it('normalizes an optional SEO host only in prefix mode', () => {
  const settings = { ...draft, siteDomain: 'Shop.Example' }
  expect(urlPlan(settings, ['pl']).options).not.toHaveProperty('siteDomain')
  expect(urlPlan({ ...settings, prefix: 'always' }, ['pl']).options).toMatchObject({
    siteDomain: 'shop.example',
  })
  expect(
    urlPlan({ ...settings, prefix: 'always', siteDomain: 'host/path' }, ['pl']).error,
  ).toContain('site domain')
})
