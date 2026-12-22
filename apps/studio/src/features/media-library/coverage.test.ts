import { it, expect } from 'vitest'
import { libraryRows, readLibrary } from './coverage'
const snapshot = {
  manifest: JSON.stringify({
    'shop.hero': { type: 'image', variants: { en: '/a.png', fr: '/f.png' } },
    intro: { type: 'video', shared: 'https://example.org/intro.mp4' },
  }),
  fallbacks: { pl: 'en' },
  revision: 'test',
}
const filter = { query: '', locale: '', type: '', status: '' }
const rows = (patch: Partial<typeof filter>) =>
  libraryRows(readLibrary(snapshot), ['en', 'pl', 'sv'], { ...filter, ...patch })
it('uses the app chain and scopes coverage to the selected languages', () => {
  expect(rows({ status: 'missing' }).map((r) => r.key)).toEqual(['shop.hero'])
  expect(rows({ status: 'missing', locale: 'pl' })).toEqual([])
  expect(rows({ status: 'fallback', locale: 'pl' })[0]?.cells).toEqual([
    { locale: 'pl', resolution: { status: 'fallback', locale: 'en', src: '/a.png' } },
  ])
  expect(rows({ status: 'shared' })[0]?.key).toBe('intro')
  expect(rows({ locale: 'sv', status: 'exact' })).toEqual([])
})
it('combines case-insensitive key or source search with media type', () => {
  expect(rows({ query: '  A.PNG ', type: 'image' })).toHaveLength(1)
  expect(rows({ query: 'shop', type: 'video' })).toEqual([])
  expect(rows({ query: 'EXAMPLE.ORG' })[0]?.key).toBe('intro')
})
