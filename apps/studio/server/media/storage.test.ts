import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  writeFileSync,
  existsSync,
  symlinkSync,
  rmSync,
  linkSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { expect, it, afterEach, beforeEach, vi } from 'vitest'
import { fileReviews } from '../refactoring/reviews'
import { mediaStorage } from './storage'

let root: string
let manifest: string
let reviews: ReturnType<typeof fileReviews>
let store: ReturnType<typeof mediaStorage>
const png =
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+ip1sAAAAASUVORK5CYII='
const draft = { key: 'shop.hero', type: 'image', locale: 'pl' }
const upload = { ...draft, name: 'hero.png', data: png }
const asset = 'public/media/pl/hero.png'
const initial = '{"shop.hero":{"type":"image","variants":{"en":"/hero.png"}}}'
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'studio-assets-'))
  mkdirSync(join(root, 'messages/media'), { recursive: true })
  manifest = join(root, 'messages/media/manifest.json')
  writeFileSync(manifest, initial)
  reviews = fileReviews(root, join(root, 'state'))
  store = mediaStorage(root, join(root, 'messages'), ['en', 'pl'], reviews)
})
afterEach(() => {
  vi.unstubAllGlobals()
  rmSync(root, { recursive: true, force: true })
})
async function step(action: string) {
  const [item] = (await reviews.query({ action: 'history' })) as {
    token: string
    revision: string
  }[]
  return reviews.query({ ...item, action })
}
it('reviews and replays the manifest and original binary bytes as one change', async () => {
  const { token } = store.preview(upload)
  expect(existsSync(join(root, asset))).toBe(false)
  expect(readFileSync(manifest, 'utf8')).toBe(initial)
  expect(await reviews.query({ token, action: 'paths' })).toEqual([
    asset,
    'messages/media/manifest.json',
  ])
  expect(await reviews.query({ token, index: 0 })).not.toHaveProperty('to', png)
  store.apply(token)
  expect(JSON.parse(readFileSync(manifest, 'utf8'))['shop.hero'].variants).toEqual({
    en: '/hero.png',
    pl: '/media/pl/hero.png',
  })
  expect(readFileSync(join(root, asset)).toString('base64')).toBe(png)
  expect(() => store.apply(token)).toThrow()
  await step('undo')
  expect(existsSync(join(root, asset))).toBe(false)
  expect(readFileSync(manifest, 'utf8')).toBe(initial)
  await step('redo')
  expect(readFileSync(join(root, asset)).toString('base64')).toBe(png)
  writeFileSync(join(root, asset), 'edited')
  await expect(step('undo')).rejects.toThrow(/changed/)
  expect(readFileSync(manifest, 'utf8')).toContain('/media/pl/')
})
it('links shared HTTPS sources without fetching and protects existing modes', () => {
  vi.stubGlobal('fetch', vi.fn())
  const source = 'https://cdn.example.org/demo.mp4'
  const input = { key: 'demo', type: 'video', source }
  store.apply(store.preview(input).token)
  expect(JSON.parse(readFileSync(manifest, 'utf8')).demo).toEqual({ type: 'video', shared: source })
  expect(() => store.preview({ ...input, locale: 'pl' })).toThrow()
  expect(fetch).not.toHaveBeenCalled()
})
it('checks public file content again before saving and never traverses links', () => {
  mkdirSync(join(root, 'public'))
  const file = join(root, 'public/a b.png')
  writeFileSync(file, 'original')
  const input = { ...draft, source: '/a%20b.png' }
  const { token } = store.preview(input)
  writeFileSync(file, 'modified')
  expect(() => store.apply(token)).toThrow(/changed/)
  expect(readFileSync(manifest, 'utf8')).toBe(initial)
  symlinkSync(file, join(root, 'public/link.png'))
  symlinkSync(join(root, 'messages'), join(root, 'public/media'), 'junction')
  expect(() => store.preview({ ...draft, source: '/link.png' })).toThrow()
  expect(() => store.preview(upload)).toThrow()
  linkSync(file, join(root, 'public/hard.png'))
  expect(() => store.preview({ ...draft, source: '/hard.png' })).toThrow()
})
it('blocks stale manifests and occupied upload paths without partial writes', () => {
  const { token } = store.preview(upload)
  writeFileSync(manifest, '{}')
  expect(() => store.apply(token)).toThrow(/changed/)
  expect(existsSync(join(root, asset))).toBe(false)
  const next = store.preview(upload)
  mkdirSync(join(root, 'public/media/pl'), { recursive: true })
  writeFileSync(join(root, asset), 'mine')
  expect(() => store.apply(next.token)).toThrow()
  expect(() => store.preview(upload)).toThrow()
  expect(readFileSync(manifest, 'utf8')).toBe('{}')
})
it.each([
  { key: 'a..b' },
  { locale: '../' },
  { locale: 'fr' },
  { name: '../a.png' },
  { name: 'a.html' },
  { data: 'PHN2Zz4=' },
  { data: '' },
  { type: 'video' },
  { source: '/a.png' },
  { data: 'a'.repeat(23 * 1024 * 1024) },
])('rejects invalid upload %#', (patch) => {
  expect(() => store.preview({ ...upload, ...patch })).toThrow()
})
it.each([
  '/../x.png',
  '/%2fetc',
  '/missing.png',
  'http://example.org',
  '//example.org',
  '/a%3Ab.png',
])('rejects invalid reference %s', (source) => {
  expect(() => store.preview({ ...draft, source })).toThrow()
})

it('restores a partially written binary batch after restarting Studio', async () => {
  const { batchJournal } = await import('../refactoring/journal')
  const state = join(root, 'state')
  const journal = batchJournal(root, state)
  const file = { path: asset, from: undefined, to: png, encoding: 'base64' as const }
  expect(() =>
    journal.run('Upload', [file], () => {
      mkdirSync(join(root, 'public/media/pl'), { recursive: true })
      writeFileSync(join(root, asset), Buffer.from(png, 'base64'))
      throw Error('interrupted')
    }),
  ).toThrow(/interrupted/)
  reviews = fileReviews(root, state)
  await step('restore')
  expect(existsSync(join(root, asset))).toBe(false)
})

it('links an existing local file without touching it during undo', async () => {
  mkdirSync(join(root, 'public'))
  const file = join(root, 'public/demo.mp4')
  writeFileSync(file, 'video')
  const input = { key: 'intro', type: 'video', source: '/demo.mp4?v=2' }
  store.apply(store.preview(input).token)
  expect(JSON.parse(readFileSync(manifest, 'utf8')).intro.shared).toBe(input.source)
  await step('undo')
  expect(readFileSync(file, 'utf8')).toBe('video')
})

it('rejects invalid manifests, unknown reviews and stale preview tokens', () => {
  const first = store.preview(upload)
  store.preview({ ...upload, name: 'other.png' })
  expect(() => store.apply(first.token)).toThrow(/expired/)
  expect(() => store.apply(undefined)).toThrow(/expired/)
  writeFileSync(manifest, '{"duplicate": {}, "duplicate": {}}')
  expect(() => store.preview(upload)).toThrow(/duplicate/)
})

it('lists the application snapshot and only returns declared local raster images', () => {
  vi.stubGlobal('fetch', vi.fn())
  mkdirSync(join(root, 'public'))
  const image = join(root, 'public/hero.png')
  writeFileSync(image, Buffer.from(png, 'base64'))
  writeFileSync(join(root, 'public/private.png'), Buffer.from(png, 'base64'))
  writeFileSync(join(root, 'messages/media/fallbacks.json'), '{"pl":"en"}')
  const snapshot = store.list()
  expect(snapshot.fallbacks).toEqual({ pl: 'en' })
  expect(snapshot.manifest).toBe(initial)
  expect(store.thumbnail('/hero.png')).toEqual({ data: png })
  expect(store.thumbnail('/private.png')).toEqual({})
  writeFileSync(image, Buffer.concat([Buffer.from(png, 'base64'), Buffer.alloc(2 * 1024 * 1024)]))
  expect(store.thumbnail('/hero.png')).toEqual({})
  writeFileSync(image, '<html>')
  expect(store.thumbnail('/hero.png')).toEqual({})
  rmSync(image)
  symlinkSync(join(root, 'public/private.png'), image)
  expect(store.thumbnail('/hero.png')).toEqual({})
  writeFileSync(manifest, '{"poster":{"type":"image","shared":"https://example.org/a.png"}}')
  expect(store.thumbnail('https://example.org/a.png')).toEqual({})
  expect(fetch).not.toHaveBeenCalled()
  expect(() => store.preview({ ...upload, revision: snapshot.revision })).toThrow(/changed/)
})
it('refuses broken fallback snapshots instead of showing misleading coverage', () => {
  const path = join(root, 'messages/media/fallbacks.json')
  writeFileSync(path, '{"en":"pl","pl":"en"}')
  expect(() => store.list()).toThrow(/fallback/i)
  writeFileSync(path, '{"en":12}')
  expect(() => store.list()).toThrow(/fallback/i)
})
it('converts only by explicit review and preserves other languages when splitting a shared asset', async () => {
  const source = 'https://example.org/hero.png'
  const common = { type: 'image', key: draft.key, source }
  expect(() => store.preview(common)).toThrow()
  store.apply(store.preview({ ...common, convert: true }).token)
  expect(JSON.parse(readFileSync(manifest, 'utf8'))[draft.key]).toEqual({
    type: 'image',
    shared: source,
  })
  const next = { ...draft, source: 'https://example.org/pl.png' }
  expect(() => store.preview(next)).toThrow()
  store.apply(store.preview({ ...next, convert: true }).token)
  expect(JSON.parse(readFileSync(manifest, 'utf8'))[draft.key].variants).toEqual({
    en: source,
    pl: next.source,
  })
  await step('undo')
  expect(JSON.parse(readFileSync(manifest, 'utf8'))[draft.key].shared).toBe(source)
})

it('reviews alt only edits, rechecks plain catalog values, preserves links on replacement and clears explicitly', async () => {
  const source = 'https://example.org/hero.png'
  const base = { ...draft, source }
  const key = 'shop.alt'
  let value = 'Blue bike'
  const media = mediaStorage(root, join(root, 'messages'), ['en', 'pl'], reviews, (locale, name) =>
    locale === 'en' && name === key ? value : undefined,
  )
  media.apply(media.preview(base).token)
  const alt = { ...base, accessibility: { altKey: key } }
  const read = () => JSON.parse(readFileSync(manifest, 'utf8'))[base.key].accessibility
  expect(() => media.preview({ ...base, accessibility: { altKey: 'missing' } })).toThrow(/catalog/)
  const pending = media.preview(alt)
  value = 'Changed'
  expect(() => media.apply(pending.token)).toThrow(/catalog/)
  expect(read()).toBeUndefined()
  value = '{count} bikes'
  expect(() => media.preview(alt)).toThrow(/plain/)
  value = 'Blue bike'
  media.apply(media.preview(alt).token)
  expect(read()).toEqual(alt.accessibility)
  media.apply(media.preview(upload).token)
  expect(read()).toEqual(alt.accessibility)
  media.apply(media.preview({ ...base, accessibility: null }).token)
  expect(read()).toBeUndefined()
  await step('undo')
  expect(read()).toEqual(alt.accessibility)
})

it('rejects broken or changed local WebVTT tracks and revalidates existing links on conversion', () => {
  mkdirSync(join(root, 'public'))
  const track = join(root, 'public/track.vtt')
  writeFileSync(track, 'invalid')
  writeFileSync(
    manifest,
    JSON.stringify({ cc: { type: 'subtitles', variants: { en: '/track.vtt' } } }),
  )
  const audio = {
    type: 'audio',
    key: 'audio',
    source: 'https://example.org/song.mp3',
    accessibility: { captions: 'cc' },
  }
  expect(() => store.preview(audio)).toThrow(/WebVTT/)
  writeFileSync(track, 'WEBVTT\n\n')
  const pending = store.preview(audio)
  writeFileSync(track, 'WEBVTT\n\nNOTE revision\n')
  expect(() => store.apply(pending.token)).toThrow(/changed/)
  store.apply(store.preview(audio).token)
  expect(() =>
    store.preview({ type: 'subtitles', key: 'cc', convert: true, source: '/track.vtt' }),
  ).toThrow(/WebVTT/)
  expect(() =>
    store.preview({
      type: 'subtitles',
      key: 'cc',
      locale: 'pl',
      source: 'https://example.org/t.srt',
    }),
  ).toThrow(/WebVTT/)
})
