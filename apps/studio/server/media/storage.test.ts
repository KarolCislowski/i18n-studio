import { mediaFiles } from '../../src/features/media'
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

it('audits references, local bytes, duplicate files, fallbacks and linked accessibility without fetching URLs', async () => {
  mkdirSync(join(root, 'public'))
  const image = Buffer.from(png, 'base64')
  for (const name of ['hero', 'copy']) writeFileSync(join(root, 'public', name + '.png'), image)
  symlinkSync(join(root, 'public/hero.png'), join(root, 'public/link.png'))
  writeFileSync(
    join(root, 'Page.tsx'),
    `import {useLocalizedMedia as local} from './messages/media/client'
 export function Page(){const assets=local(); return [assets('film'), assets.details('film'),assets('absent')]}`,
  )
  writeFileSync(join(root, 'messages/media/fallbacks.json'), '{"pl":"en"}')
  writeFileSync(
    manifest,
    JSON.stringify({
      film: {
        type: 'video',
        shared: 'https://example.org/tour.mp4',
        accessibility: { poster: 'hero', labelKey: 'film.title' },
      },
      hero: { type: 'image', variants: { en: '/hero.png' }, accessibility: { altKey: 'hero.alt' } },
      copy: { type: 'image', shared: '/copy.png', accessibility: { decorative: true } },
      broken: { type: 'image', variants: { pl: '/link.png' } },
      missing: { type: 'audio', shared: '/missing.mp3' },
    }),
  )
  vi.stubGlobal('fetch', vi.fn())
  const media = mediaStorage(root, join(root, 'messages'), ['en', 'pl'], reviews, (code, key) =>
    code === 'en' && key === 'hero.alt' ? 'Cover' : undefined,
  )
  const scan = () => media.health(media.list().revision)
  const report = await scan()
  expect(report.files).toContainEqual(
    expect.objectContaining({ source: '/hero.png', width: 1, height: 1, bytes: image.length }),
  )
  const codes = (key: string) => report.issues.filter((i) => i.key === key).map((i) => i.code)
  expect(codes('film')).toEqual(
    expect.arrayContaining(['Missing text', 'No captions', 'No transcript']),
  )
  expect(codes('film')).not.toContain('Possibly unused')
  expect(codes('hero')).toContain('Fallback')
  expect(codes('hero')).not.toContain('Possibly unused')
  expect(codes('copy')).toEqual(expect.arrayContaining(['Duplicate', 'Possibly unused']))
  expect(codes('copy')).not.toContain('No alternative text')
  expect(codes('absent')).toContain('Unknown key')
  expect(codes('broken')).toEqual(
    expect.arrayContaining(['Unavailable file', 'Missing variant', 'No alternative text']),
  )
  expect(codes('missing')).toContain('Unavailable file')
  expect(report.issues.some((i) => i.code === 'Changed source')).toBe(false)
  writeFileSync(join(root, 'public/hero.png'), Buffer.concat([image, Buffer.from('new')]))
  expect((await scan()).issues).toContainEqual(
    expect.objectContaining({ key: 'hero', code: 'Changed source' }),
  )
  expect(fetch).not.toHaveBeenCalled()
  await expect(media.health('stale')).rejects.toThrow(/Reload/)
})

it('marks dynamic media calls uncertain and respects source exclusions', async () => {
  writeFileSync(join(root, 'messages/media/fallbacks.json'), '{}')
  writeFileSync(join(root, 'Page.tsx'), 'const media=await getLocalizedMedia(); media(key)')
  mkdirSync(join(root, 'ignored'))
  writeFileSync(join(root, '.i18n-studioignore'), 'ignored')
  writeFileSync(join(root, 'ignored/Page.tsx'), "const media=useLocalizedMedia(); media('absent')")
  const result = await store.health(store.list().revision)
  expect(result.dynamic).toBe(1)
  expect(
    result.issues.some((issue) => issue.code === 'Possibly unused' || issue.code === 'Unknown key'),
  ).toBe(false)
})

it('only previews declared local audio and video with matching signatures', () => {
  mkdirSync(join(root, 'public'))
  const bytes = Buffer.from('ID3test')
  writeFileSync(join(root, 'public/sound.mp3'), bytes)
  writeFileSync(join(root, 'public/secret.mp3'), bytes)
  writeFileSync(manifest, JSON.stringify({ clip: { type: 'audio', shared: '/sound.mp3' } }))
  expect(store.clip('/sound.mp3')).toEqual({ data: bytes.toString('base64'), type: 'audio' })
  expect(store.clip('/secret.mp3')).toEqual({})
  writeFileSync(join(root, 'public/sound.mp3'), 'invalid')
  expect(store.clip('/sound.mp3')).toEqual({})
})

it('preserves market overrides when editing a global variant', () => {
  const markets = { se: { shared: '/se.png' } }
  writeFileSync(
    manifest,
    JSON.stringify({ 'shop.hero': { type: 'image', variants: { en: '/a.png' }, markets } }),
  )
  store.apply(store.preview(upload).token)
  expect(JSON.parse(readFileSync(manifest, 'utf8'))['shop.hero'].markets).toEqual(markets)
})

it('previews market audio without allowing the global editor to add a misleading default', () => {
  mkdirSync(join(root, 'public'))
  const bytes = Buffer.from('ID3test')
  writeFileSync(join(root, 'public/sound.mp3'), bytes)
  writeFileSync(
    manifest,
    JSON.stringify({
      clip: { type: 'audio', marketRequired: true, markets: { se: { shared: '/sound.mp3' } } },
    }),
  )
  expect(store.clip('/sound.mp3')).toEqual({ type: 'audio', data: bytes.toString('base64') })
  expect(() =>
    store.preview({ key: 'clip', type: 'audio', locale: 'pl', source: '/sound.mp3' }),
  ).toThrow(/market/i)
})

function marketProject() {
  for (const [file, text] of Object.entries(mediaFiles()))
    if (file !== 'manifest.json') writeFileSync(join(root, 'messages/media', file), text)
  return join(root, 'messages/media/markets.json')
}
const add = { action: 'add', id: 'se', name: 'Sweden' }
it('requires an upgrade and protects market edits against stale media and helper changes', async () => {
  expect(() => store.previewMarkets(add)).toThrow(/upgrade/)
  const path = marketProject()
  const request = { ...add, revision: store.list().revision }
  expect(() => store.previewMarkets({ ...request, id: 'SE' })).toThrow(/market/i)
  const { token } = store.previewMarkets(request)
  expect(readFileSync(path, 'utf8')).toBe('[]\n')
  writeFileSync(manifest, '{}')
  expect(() => store.apply(token)).toThrow(/changed/i)
  writeFileSync(manifest, initial)
  store.apply(store.previewMarkets(request).token)
  expect(store.list().markets).toEqual([{ id: 'se', name: 'Sweden' }])
  expect(() => store.previewMarkets(request)).toThrow(/changed/i)
  await step('undo')
  expect(store.list().markets).toEqual([])
  const next = store.previewMarkets(request)
  writeFileSync(join(root, 'messages/media/client.ts'), 'custom')
  expect(() => store.apply(next.token)).toThrow(/helper/i)
})
it('edits scoped sources, protects required keys and prevents removing referenced IDs', async () => {
  const path = marketProject()
  writeFileSync(path, '[{"id":"se","name":"Sweden"}]')
  const source = 'https://example.org/se.png'
  const edit = { key: 'shop.hero', type: 'image', market: 'se', source, marketRequired: true }
  const current = () => ({ revision: store.list().revision })
  const save = (data: object) =>
    store.apply(store.preview({ ...edit, ...current(), ...data }).token)
  save({ accessibility: { decorative: true } })
  expect(() => store.previewMarkets({ ...current(), action: 'remove', id: 'se' })).toThrow(
    /shop.hero/,
  )
  expect(() => save({ market: 'xx' })).toThrow(/market/i)
  save({ locale: 'pl', convert: true, source: 'https://example.org/pl.png' })
  const entry = () => JSON.parse(store.list().manifest)['shop.hero']
  expect(entry()).toMatchObject({
    variants: { en: '/hero.png' },
    marketRequired: true,
    accessibility: { decorative: true },
    markets: { se: { variants: { en: source, pl: 'https://example.org/pl.png' } } },
  })
  await step('undo')
  expect(entry().markets.se.shared).toBe(source)
  expect(() => save({ removeMarket: true })).toThrow(/required/i)
  save({ marketRequired: false })
  save({ removeMarket: true, marketRequired: false })
  expect(entry().markets).toBeUndefined()
  store.apply(store.previewMarkets({ ...current(), action: 'remove', id: 'se' }).token)
  expect(store.list().markets).toEqual([])
  writeFileSync(path, '[{"id":"se","name":"Sweden"}]')
  save({ key: 'new' })
  expect(() => save({ key: 'new', removeMarket: true, marketRequired: false })).toThrow(/global/i)
})
it('reports a recoverable conflict when the market list changes after upload review', () => {
  const path = marketProject()
  writeFileSync(path, '[{"id":"se","name":"Sweden"}]')
  const review = store.preview({
    ...upload,
    revision: store.list().revision,
    market: 'se',
    marketRequired: false,
  })
  writeFileSync(path, '[]')
  expect(() => store.apply(review.token)).toThrow(/Reload/i)
  expect(existsSync(join(root, asset))).toBe(false)
  expect(readFileSync(manifest, 'utf8')).toBe(initial)
})

it('offers only registered preview markets and stays empty for legacy installations', () => {
  expect(store.marketOptions()).toEqual([])
  const path = marketProject()
  writeFileSync(path, '[{"id":"se","name":"Sweden"}]')
  expect(store.marketOptions()).toEqual([{ id: 'se', name: 'Sweden' }])
})

it('audits every market file with separate baselines and no false required global gaps', async () => {
  const path = marketProject()
  writeFileSync(path, '[{"id":"se","name":"Sweden"},{"id":"pl","name":"Poland"}]')
  mkdirSync(join(root, 'public'))
  const asset = join(root, 'public/se.vtt')
  writeFileSync(asset, 'WEBVTT\n\n')
  writeFileSync(
    manifest,
    JSON.stringify({
      track: {
        type: 'subtitles',
        marketRequired: true,
        markets: {
          se: { variants: { en: '/se.vtt' } },
          pl: { variants: { en: '/missing.vtt' } },
          dk: { shared: 'https://example.org/shared.vtt' },
        },
      },
    }),
  )
  const scan = () => store.health(store.list().revision)
  const report = await scan()
  expect(report.files).toContainEqual(
    expect.objectContaining({ key: 'track', locale: 'en', market: 'se', bytes: 8 }),
  )
  expect(report.issues.some((i) => i.code === 'Missing variant')).toBe(false)
  expect(report.issues).toContainEqual(
    expect.objectContaining({ code: 'Unregistered market', detail: expect.stringContaining('dk') }),
  )
  expect(report.issues).toContainEqual(
    expect.objectContaining({ code: 'Unavailable file', detail: expect.stringContaining('pl') }),
  )
  writeFileSync(asset, 'invalid')
  const changed = (await scan()).issues
  for (const code of ['Invalid WebVTT', 'Changed source'])
    expect(changed).toContainEqual(
      expect.objectContaining({ code, detail: expect.stringContaining('se') }),
    )
  expect(changed.filter((i) => i.code === 'Changed source')).toHaveLength(1)
})
it('rejects stale market and fallback rules before scanning', async () => {
  const path = marketProject()
  const first = store.list().revision
  writeFileSync(path, '[{"id":"se","name":"Sweden"}]')
  await expect(store.health(first)).rejects.toThrow(/Reload/)
  const second = store.list().revision
  writeFileSync(join(root, 'messages/media/fallbacks.json'), '{"pl":"en"}')
  await expect(store.health(second)).rejects.toThrow(/Reload/)
})
