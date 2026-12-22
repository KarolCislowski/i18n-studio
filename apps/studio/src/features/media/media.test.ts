import { expect, it } from 'vitest'
import { resolveMediaDetails, mediaFiles, parseMediaManifest, resolveMedia } from './index'

const variants = { en: '/media/en/banner.webp', de: 'https://cdn.example.org/de/hero.webp?w=800' }
const example = JSON.stringify({
  'home.hero.banner': { type: 'image', variants },
  'intro.film': { type: 'video', shared: '/media/shared/tour.mp4' },
  'intro.captions': { type: 'subtitles', variants: { 'de-AT': '/media/de-AT/tour.vtt' } },
  'intro.voice': { type: 'audio', variants: { pl: '/media/pl/voice.mp3' } },
  'legal.terms': { type: 'document', shared: '/media/Regulamin%20sklepu.pdf' },
})

it('reads independent video, caption and audio sources alongside images and documents', () => {
  expect(parseMediaManifest(example)).toEqual(JSON.parse(example))
  expect(parseMediaManifest('{}')).toEqual({})
})

it('distinguishes direct, shared and inherited media without changing the manifest', () => {
  const media = parseMediaManifest(example)
  const links = { 'de-AT': 'de', de: 'en', sv: 'de-AT' }
  expect(resolveMedia(media, 'intro.captions', 'de-AT', links)).toEqual({
    status: 'exact',
    locale: 'de-AT',
    src: '/media/de-AT/tour.vtt',
  })
  expect(resolveMedia(media, 'home.hero.banner', 'sv', links)).toEqual({
    status: 'fallback',
    locale: 'de',
    src: variants.de,
  })
  expect(resolveMedia(media, 'intro.film', 'pl', links)).toEqual({
    status: 'shared',
    src: '/media/shared/tour.mp4',
  })
  expect(media).toEqual(JSON.parse(example))
})

it('does not infer parent languages, follow inherited properties or guess a default', () => {
  const media = parseMediaManifest(example)
  expect(resolveMedia(media, 'home.hero.banner', 'de-AT')).toEqual({ status: 'missing' })
  expect(resolveMedia(media, 'home.hero.banner', 'sv', Object.create({ sv: 'de' }))).toEqual({
    status: 'missing',
  })
  expect(resolveMedia(media, 'toString', 'en')).toEqual({ status: 'missing' })
  expect(() => resolveMedia(media, 'home.hero.banner', 'de', { de: 'en', en: 'de' })).toThrow(
    /cycle/i,
  )
})

it.each([
  '[]',
  'null',
  '{',
  '{"a":null}',
  '{"a":1}',
  '{"a":{"type":"image","shared":"/x"},}',
  '{"a":{"type":"image","shared":"/x"},"a":{"type":"video","shared":"/y"}}',
  '{"a":{"type":"image","variants":{"en":"/a","\\u0065n":"/b"}}}',
  '{"a":{"type":"image","type":"video","shared":"/x"}}',
])('rejects invalid or ambiguous JSON %s', (text) => {
  expect(() => parseMediaManifest(text)).toThrow(/media/i)
})
it.each(['', 'a..b', 'a.', ' foo', '__proto__', 'a.constructor', 'prototype'])(
  'rejects invalid media key %j',
  (key) => {
    expect(() =>
      parseMediaManifest(JSON.stringify({ [key]: { type: 'image', shared: '/x' } })),
    ).toThrow(/key/i)
  },
)
it.each([
  { type: 'image' },
  { type: 'image', shared: '/a', variants },
  { type: 'image', variants: {} },
  { type: 'image', variants: { 'en-us': '/x' } },
  { type: 'audio', variants: { pl: false } },
  { type: 'image', variants: { 'not a locale': '/x' } },
  { type: 'other', shared: '/x' },
  { type: 'image', shared: '/x', unexpected: true },
])('rejects invalid entries %j', (entry) => {
  expect(() => parseMediaManifest(JSON.stringify({ banner: entry }))).toThrow(/banner/)
})
it.each([
  '',
  '/',
  'relative.jpg',
  '//cdn.test/a',
  '/a/../b',
  '/%2e%2e/b',
  '/a%2fb',
  '/a%5Cb',
  '/a%00b',
  '/a\\b',
  '/x\ny',
  '/broken%xx',
  'data:image/png;base64,abc',
  'javascript:alert(1)',
  'http://cdn.test/a',
  'https://user:pass@cdn.test/a',
  'https:///a',
  'https://',
])('rejects unsafe sources %j', (src) => {
  expect(() =>
    parseMediaManifest(JSON.stringify({ banner: { type: 'image', shared: src } })),
  ).toThrow(/banner/)
})

it('rejects credentials without exposing the source in diagnostics', () => {
  const manifest = JSON.stringify({
    welcome: { type: 'video', variants: { en: 'https://demo:secret@cdn.example.org/welcome.mp4' } },
  })
  expect(() => parseMediaManifest(manifest)).toThrow(/^Invalid media source at welcome \(en\)\.$/)
})

it('rejects explicitly empty URL credentials and paths containing a double-encoded separator', () => {
  for (const shared of ['https://@cdn.example.org/banner', '/media/%252e%252e%252fprivate.png']) {
    expect(() => parseMediaManifest(JSON.stringify({ banner: { type: 'image', shared } }))).toThrow(
      /source/,
    )
  }
})

it('never returns unsafe sources from hand-edited JSON in the app', () => {
  const manifest = {
    poster: { type: 'image', shared: 'javascript:alert(1)' },
    intro: { type: 'video', variants: { en: '//example.org/intro.mp4' } },
  } as const
  expect(resolveMedia(manifest, 'poster', 'en')).toEqual({ status: 'missing' })
  expect(resolveMedia(manifest, 'intro', 'pl', { pl: 'en' })).toEqual({ status: 'missing' })
})

it('generates empty catalogs with separate adapters and no project runtime dependencies beyond next-intl', () => {
  const files = mediaFiles()
  expect(files['manifest.json']).toBe('{}\n')
  expect(files['fallbacks.json']).toBe('{}\n')
  expect(Object.values(files).join('\n')).not.toMatch(/dev-i18n-studio|jsonc-parser|\.\.\//)
  expect(files['client.ts']).not.toContain('next-intl/server')
  expect(files['resolveMedia.ts']).not.toContain('mergeMessages')
})

const accessible = {
  film: {
    type: 'video',
    shared: '/film.mp4',
    accessibility: {
      poster: 'poster',
      captions: 'cc',
      transcript: 'script',
      labelKey: 'tour.title',
    },
  },
  poster: {
    type: 'image',
    variants: { en: '/cover.jpg' },
    accessibility: { altKey: 'tour.cover' },
  },
  divider: { type: 'image', shared: '/line.png', accessibility: { decorative: true } },
  cc: { type: 'subtitles', variants: { pl: '/pl.vtt?rev=1' } },
  script: { type: 'document', variants: { sv: '/sv.pdf' } },
}
it('resolves independent poster, transcript and actual caption language for a shared video', () => {
  const data = parseMediaManifest(JSON.stringify(accessible))
  expect(data).toEqual(accessible)
  expect(resolveMediaDetails(data, 'film', 'sv', { sv: 'pl', pl: 'en' })).toEqual({
    poster: '/cover.jpg',
    captions: { src: '/pl.vtt?rev=1', srcLang: 'pl' },
    transcript: '/sv.pdf',
    labelKey: 'tour.title',
  })
  expect(resolveMediaDetails(data, 'film', 'fr')).toEqual({ labelKey: 'tour.title' })
  expect(resolveMediaDetails(data, 'poster', 'en')).toEqual({ altKey: 'tour.cover' })
  expect(resolveMediaDetails(data, 'divider', 'en')).toEqual({ decorative: true })
  expect(resolveMediaDetails(data, 'missing', 'en')).toEqual({})
})
it.each([
  { altKey: 'a', decorative: true },
  { decorative: false },
  { altKey: '' },
  { altKey: 123 },
  { altKey: 'a', unknown: 'b' },
  { poster: 'poster' },
  { captions: 'cc' },
  { transcript: 'script' },
])('rejects invalid image bindings %j', (accessibility) => {
  expect(() =>
    parseMediaManifest(
      JSON.stringify({ ...accessible, poster: { ...accessible.poster, accessibility } }),
    ),
  ).toThrow()
})
it.each([
  { captions: 'script' },
  { poster: 'absent' },
  { transcript: 'poster' },
  { captions: 'bad' },
  { captions: 'shared' },
  { altKey: 'alt' },
  { labelKey: ' ' },
])('rejects invalid player bindings %j', (accessibility) => {
  expect(() =>
    parseMediaManifest(
      JSON.stringify({
        ...accessible,
        bad: { type: 'subtitles', variants: { en: '/a.srt' } },
        shared: { type: 'subtitles', shared: '/file.vtt' },
        film: { ...accessible.film, accessibility },
      }),
    ),
  ).toThrow()
})
