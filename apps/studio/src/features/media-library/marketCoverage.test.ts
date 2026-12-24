import { it, expect } from 'vitest'
import { readLibrary } from './coverage'
import { marketCoverage } from './marketCoverage'

const snapshot = readLibrary({
  markets: [
    { id: 'se', name: 'Sweden' },
    { id: 'dk', name: 'Denmark' },
  ],
  fallbacks: { pl: 'en' },
  revision: 'test',
  manifest: JSON.stringify({
    film: {
      type: 'video',
      shared: '/global.mp4',
      markets: { se: { shared: '/se.mp4' } },
      accessibility: { poster: 'cover', captions: 'cc', transcript: 'notes' },
    },
    cover: {
      type: 'image',
      variants: { en: '/cover.png' },
      markets: { se: { variants: { sv: '/sv.png' } } },
    },
    cc: {
      type: 'subtitles',
      variants: { en: '/world.vtt' },
      markets: { se: { variants: { en: '/se.vtt' } } },
    },
    notes: { type: 'document', shared: '/notes.pdf' },
    terms: {
      type: 'document',
      marketRequired: true,
      markets: { se: { variants: { pl: '/terms.pdf' } } },
    },
  }),
})
it('counts each key once per selection and checks linked resources against the resolved parent', () => {
  const global = marketCoverage(snapshot, 'pl', '')
  expect(global.rows.map((row) => row.key)).not.toContain('terms')
  expect(global.excluded).toBe(1)
  const sweden = marketCoverage(snapshot, 'pl', 'se')
  expect(sweden.counts).toEqual({ exact: 1, shared: 2, fallback: 1, global: 1, missing: 0 })
  expect(sweden.rows.find((row) => row.key === 'film')?.missingLinks).toEqual([
    'poster · cover',
    'transcript · notes',
  ])
  expect(sweden.rows.find((row) => row.key === 'cc')?.source).toBe('/se.vtt')
  expect(sweden.rows.find((row) => row.key === 'cover')?.detail).toContain('en')
  const denmark = marketCoverage(snapshot, 'pl', 'dk')
  expect(denmark.rows.find((row) => row.key === 'terms')).toMatchObject({
    status: 'missing',
    required: true,
  })
  expect(denmark.rows.find((row) => row.key === 'film')).toMatchObject({
    status: 'global',
    missingLinks: [],
  })
})
