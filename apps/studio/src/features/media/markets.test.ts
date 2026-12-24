import { expect, it, describe } from 'vitest'
import { parseMediaManifest, resolveMedia, resolveMediaDetails } from './index'
import * as generated from '../../../../playground-next/src/shared/i18n/media/resolveMedia'

const marketSources = {
  se: { variants: { pl: '/se/pl', en: '/se/en' } },
  pl: { shared: '/pl/all' },
}
const film = { type: 'video', shared: '/world', markets: marketSources }
const data = { film, terms: { type: 'document', marketRequired: true, markets: marketSources } }
const fallbacks = { 'pl-PL': 'pl' }

describe.each([
  ['Studio', { resolveMedia, resolveMediaDetails }],
  ['generated', generated],
] as const)('%s market lookup', (_, api) => {
  it.each([
    ['pl', 'se', 'exact', '/se/pl'],
    ['pl', 'pl', 'shared', '/pl/all'],
    ['en', 'se', 'exact', '/se/en'],
    ['pl-PL', 'se', 'fallback', '/se/pl'],
    ['sv', 'se', 'shared', '/world'],
    ['se', undefined, 'shared', '/world'],
    ['pl', 'dk', 'shared', '/world'],
  ] as const)('resolves %s in %s', (locale, market, status, src) => {
    const value = api.resolveMedia(data, 'film', locale, fallbacks, market)
    expect(value).toEqual({
      status,
      src,
      ...(src === '/world' ? {} : { market }),
      ...(market === 'dk' ? { marketFallback: 'unlisted' } : {}),
      ...(market === 'se' && locale === 'sv' ? { marketFallback: 'unavailable' } : {}),
      ...(status === 'shared' ? {} : { locale: status === 'fallback' ? 'pl' : locale }),
    })
  })
  it('never borrows from another market or a global source for required assets', () => {
    for (const market of [undefined, 'dk', 'se']) {
      expect(api.resolveMedia(data, 'terms', 'fr', {}, market)).toEqual({ status: 'missing' })
      expect(
        api.resolveMedia({ film: { ...film, marketRequired: true } }, 'film', 'fr', {}, market),
      ).toEqual({ status: 'missing' })
    }
    expect(api.resolveMedia(data, 'terms', 'pl', {}, 'se')).toMatchObject({ src: '/se/pl' })
    expect(() => api.resolveMedia(data, 'terms', 'pl', { pl: 'en', en: 'pl' }, 'se')).toThrow(
      /cycle/i,
    )
  })
  it('keeps linked sources with the selected film and reports the actual caption language', () => {
    const manifest = {
      film: {
        ...film,
        accessibility: { poster: 'cover', captions: 'cc', transcript: 'script', labelKey: 'title' },
      },
      cover: { shared: '/world.jpg', markets: { pl: { shared: '/pl.jpg' } } },
      script: { shared: '/world.pdf', markets: { se: { shared: '/se.pdf' } } },
      cc: { variants: { pl: '/world.vtt' }, markets: { se: { variants: { pl: '/se.vtt' } } } },
    }
    expect(api.resolveMediaDetails(manifest, 'film', 'pl-PL', fallbacks, 'se')).toEqual({
      labelKey: 'title',
      transcript: '/se.pdf',
      captions: { src: '/se.vtt', srcLang: 'pl' },
    })
    expect(api.resolveMediaDetails(manifest, 'film', 'fr', {}, 'se')).toEqual({
      labelKey: 'title',
      poster: '/world.jpg',
      transcript: '/world.pdf',
    })
    expect(
      api.resolveMediaDetails(
        { ...manifest, film: { ...manifest.film, marketRequired: true } },
        'film',
        'fr',
        {},
        'se',
      ),
    ).toEqual({})
  })
})
it('round trips market-only and global media', () => {
  expect(parseMediaManifest(JSON.stringify(data))).toEqual(data)
})
it.each<Record<string, unknown>>([
  { markets: {} },
  { markets: { 'bad id': { shared: '/a' } } },
  { markets: { constructor: { shared: '/a' } } },
  { markets: { se: { shared: '/../a' } } },
  { markets: { se: { variants: { 'en-us': '/a' } } } },
  { markets: { se: { shared: '/a', variants: { pl: '/x' } } } },
  { markets: { se: { shared: '/a', type: 'audio' } } },
  { marketRequired: true },
  { markets: marketSources, marketRequired: 'true' },
])('rejects invalid overrides %j', (extra) => {
  expect(() =>
    parseMediaManifest(JSON.stringify({ film: { type: 'video', shared: '/film', ...extra } })),
  ).toThrow()
})
it('rejects duplicate market IDs and invalid caption sources', () => {
  expect(() =>
    parseMediaManifest(
      '{"x":{"type":"image","shared":"/x","markets":{"se":{"shared":"/x"},"se":{"shared":"/y"}}}}',
    ),
  ).toThrow(/duplicate/)
  const linked = {
    film: { ...film, accessibility: { captions: 'cc' } },
    cc: {
      type: 'subtitles',
      variants: { pl: '/a.vtt' },
      markets: { se: { variants: { pl: '/x.mp4' } } },
    },
  }
  expect(() => parseMediaManifest(JSON.stringify(linked))).toThrow(/WebVTT/)
})
