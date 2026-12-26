import { it, expect } from 'vitest'
import { readTarget, type MediaTarget } from './target'
import { inspectedSources } from './matches'
import type { Snapshot } from '../media-library'

const message = { type: 'i18n:media', kind: 'video', locale: 'pl', source: '/movie.webm' }
it('rejects unknown kinds and locales and discards malformed attributes and private URLs', () => {
  for (const patch of [{ locale: 'de' }, { kind: 'document' }, { source: 'x'.repeat(4097) }])
    expect(readTarget({ ...message, ...patch }, ['pl'], '')).toBeUndefined()
  const result = readTarget(
    {
      ...message,
      source: 'https://user:pass@example.org/file',
      parts: [null, { key: 4, label: 'Name' }, { label: 'Title', key: 'label' }],
      resources: [{ label: 'Poster', source: 'javascript:void(0)' }],
    },
    ['pl'],
    'se',
  )
  expect(result).toMatchObject({
    source: '',
    market: 'se',
    parts: [{ label: 'Title', key: 'label' }],
    resources: [],
  })
})
const target: MediaTarget = {
  type: 'video',
  locale: 'pl',
  source: message.source,
  background: false,
  market: 'se',
  parts: [],
  resources: [],
}
const snapshot: Snapshot = {
  revision: '1',
  markets: [{ id: 'se', name: 'Sweden' }],
  fallbacks: { pl: 'en' },
  manifest: {
    movie: {
      type: 'video',
      marketRequired: true,
      markets: { se: { shared: message.source } },
      accessibility: { poster: 'cover', captions: 'cc', transcript: 'script' },
    },
    cover: {
      type: 'image',
      marketRequired: true,
      markets: { se: { variants: { en: '/cover.png' } } },
    },
    cc: { type: 'subtitles', variants: { en: '/global.vtt' } },
    script: {
      type: 'document',
      marketRequired: true,
      markets: { se: { variants: { en: '/instructions.pdf' } } },
    },
    other: { type: 'video', variants: { sv: message.source } },
    unrelated: { type: 'audio', shared: message.source },
  },
}
it('opens linked poster and transcript at their actual fallback source without mixing markets', () => {
  const { matches, other } = inspectedSources(snapshot, target)
  expect(other).toEqual(['other'])
  expect(matches).toHaveLength(1)
  expect(matches[0]?.links).toMatchObject([
    { field: 'poster', editor: { initialMarket: 'se', locale: 'en', initialKey: 'cover' } },
    { field: 'captions', editor: undefined, url: undefined },
    { field: 'transcript', editor: { initialMarket: 'se', locale: 'en', initialKey: 'script' } },
  ])
})
it('avoids selecting a different registered market for an unregistered match', () => {
  expect(inspectedSources({ ...snapshot, markets: [] }, target).matches[0]?.editor).toBeUndefined()
})
