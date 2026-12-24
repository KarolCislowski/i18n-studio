import { read as readOptional } from './selection'
import { registry, editMarkets, scopedSources } from './markets'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, openSync, closeSync, readSync } from 'node:fs'
import { relative, sep } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { mediaUrls, parseMediaManifest } from '../../src/features/media'
import { record } from '../../src/shared/metadata'
import { commit, matches, projectFile } from '../setup/fileChanges'
import type { Reviews } from '../refactoring/reviews'
import { fallbackChain } from '../../src/shared/fallbacks'
import { checkText, type Lookup } from './catalogText'
import { matchesClip, upload, rasterImage, webVtt } from './upload'

function parse(text: string) {
  try {
    return parseMediaManifest(text)
  } catch (error) {
    throw new CatalogError(error instanceof Error ? error.message : 'Invalid media manifest.')
  }
}

export function existing(root: string, path: string) {
  try {
    const file = projectFile(root, path)
    const info = lstatSync(file)
    if (info.isFile() && info.nlink === 1) return file
  } catch {
    /* Report a project-relative path only. */
  }
  throw new CatalogError('Expected a regular project file at ' + path + '.')
}

export function publicFile(root: string, source: string) {
  const path = decodeURIComponent(source.split(/[?#]/, 1)[0] ?? '')
  if (path.includes(':') || path.split('/').some((segment) => segment.startsWith('.')))
    throw new CatalogError('Invalid public path.')
  return existing(root, 'public' + path)
}

export function revision(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

export function fingerprint(root: string, source: string) {
  if (!source.startsWith('/')) return
  const file = publicFile(root, source)
  const hash = createHash('sha256')
  const bytes = Buffer.alloc(65536)
  const fd = openSync(file, 'r')
  try {
    for (let count = readSync(fd, bytes); count; count = readSync(fd, bytes))
      hash.update(bytes.subarray(0, count))
    return hash.digest('hex')
  } finally {
    closeSync(fd)
  }
}

export function mediaStorage(
  root: string,
  directory: string,
  locales: string[],
  reviews: Reviews,
  lookup?: Lookup,
  rows?: () => { key: string; values: Record<string, string> }[],
) {
  const path = relative(root, directory)
    .split(sep)
    .concat('media', 'manifest.json')
    .filter(Boolean)
    .join('/')
  let pending: { token: string; save: () => void } | undefined
  function read() {
    let from: string
    try {
      from = readFileSync(existing(root, path), 'utf8')
    } catch {
      throw new CatalogError(
        'Media manifest unavailable. Run dev-i18n-studio media init in your app or check the existing file.',
      )
    }
    const manifest = parse(from)
    return { from, manifest }
  }
  const folder = path.slice(0, -'/manifest.json'.length)
  function marketOptions() {
    return registry(root, folder)?.markets ?? []
  }
  function snapshot() {
    const { from, manifest } = read()
    const data = registry(root, folder)
    const rules = data ? readOptional(root, folder + '/fallbacks.json') : undefined
    const digest = revision(data ? JSON.stringify([from, data.from, rules]) : from)
    return { from, manifest, data, digest, rules }
  }
  function previewMarkets(input: unknown) {
    const { manifest, data, digest, from } = snapshot()
    if (!data) throw new CatalogError('Run dev-i18n-studio media upgrade first.')
    if (!record(input) || input.revision !== digest)
      throw new CatalogError('Media changed. Reload markets.')
    const changes = [
      { path: data.path, from: data.from, to: editMarkets(input, data.markets, manifest) },
    ]
    const token = randomUUID()
    const batch = reviews.stage(token, 'Media markets', changes)
    pending = {
      token,
      save() {
        data.verify()
        if (read().from !== from) throw new CatalogError('Media changed. Reload markets.')
        batch.apply(() => commit(root, changes))
      },
    }
    return { token }
  }
  function list() {
    const { from, data: registration, digest, rules } = snapshot()
    try {
      const data: unknown = JSON.parse(
        rules ?? readFileSync(existing(root, folder + '/fallbacks.json'), 'utf8'),
      )
      if (!record(data)) throw Error()
      const fallbacks: Record<string, string> = {}
      for (const [code, target] of Object.entries(data)) {
        if (
          typeof target !== 'string' ||
          !/^[a-z][\w-]*$/i.test(code) ||
          !/^[a-z][\w-]*$/i.test(target)
        )
          throw Error()
        fallbacks[code] = target
      }
      for (const code of Object.keys(fallbacks)) fallbackChain(code, fallbacks)
      return {
        manifest: from,
        revision: digest,
        fallbacks,
        ...(registration && { markets: registration.markets }),
      }
    } catch {
      throw new CatalogError('Check media/fallbacks.json for missing or invalid fallback settings.')
    }
  }
  function thumbnail(source: unknown) {
    if (typeof source !== 'string' || !source.startsWith('/')) return {}
    const { manifest } = read()
    const declared = Object.values(manifest).some(
      (entry) => entry.type === 'image' && mediaUrls(entry).includes(source),
    )
    if (!declared) return {}
    return rasterThumbnail(root, source)
  }
  function preview(input: unknown) {
    if (!record(input) || typeof input.key !== 'string' || typeof input.type !== 'string')
      throw new CatalogError('Enter a media key and type.')
    const { key, type, locale } = input
    if (
      locale !== undefined &&
      (typeof locale !== 'string' || !locales.includes(locale) || !/^\w[\w-]*$/.test(locale))
    )
      throw new CatalogError('Choose a configured language.')
    const { from, manifest, data, digest: expected } = snapshot()
    const market = input.market
    const remove = input.removeMarket === true
    const scoped = market !== undefined || input.marketRequired !== undefined || remove
    if ((scoped || input.revision !== undefined) && input.revision !== expected)
      throw new CatalogError('Media changed. Reload the library before editing.')
    if (scoped && (!data || typeof input.marketRequired !== 'boolean'))
      throw new CatalogError('Check market settings and upgrade the media helpers.')
    if (
      (remove || market !== undefined) &&
      (typeof market !== 'string' || !data?.markets.some((item) => item.id === market))
    )
      throw new CatalogError('Choose a registered market.')
    const previous = Object.hasOwn(manifest, key) ? manifest[key] : undefined
    if (previous?.marketRequired && !scoped)
      throw new CatalogError('Edit required market sources in Media Library.')
    const group = market ? previous?.markets?.[market] : previous
    if (
      (previous && previous.type !== type) ||
      (!remove &&
        (group?.shared || group?.variants) &&
        input.convert !== true &&
        (group.shared !== undefined) !== (locale === undefined))
    )
      throw new CatalogError('Keep the existing media type and language mode or choose a new key.')
    const file =
      !remove && ('data' in input || 'name' in input)
        ? upload(input.name, input.data, type, locale ?? 'shared')
        : undefined
    if (file && ('source' in input || !matches(root, file)))
      throw new CatalogError('Upload destination unavailable. Choose a different file name.')
    const source = remove ? '' : file ? file.path.slice('public'.length) : input.source
    if (typeof source !== 'string') throw new CatalogError('Enter a media source.')
    const sources = remove
      ? undefined
      : locale === undefined
        ? { shared: source }
        : {
            variants: {
              ...(group?.shared
                ? Object.fromEntries(locales.map((code) => [code, group.shared]))
                : group?.variants),
              [locale]: source,
            },
          }
    const required = scoped ? input.marketRequired === true : !!previous?.marketRequired
    const entry = { type, ...scopedSources(previous, market, required, sources) }
    const accessibility =
      remove || input.accessibility === undefined ? previous?.accessibility : input.accessibility
    const next =
      accessibility === null || accessibility === undefined ? entry : { ...entry, accessibility }
    const to = JSON.stringify({ ...manifest, [key]: next }, null, 2) + '\n'
    const updated = parse(to)
    const links = updated[key]?.accessibility
    const verifyText = checkText(links?.altKey ?? links?.labelKey, locales, lookup)
    const related = new Map<string, string>()
    function checkResource(url: string, track: boolean) {
      if (!url.startsWith('/') || (file && url === source)) return
      if (track) {
        const fd = openSync(publicFile(root, url), 'r')
        try {
          const bytes = Buffer.alloc(12)
          if (!webVtt(bytes.subarray(0, readSync(fd, bytes))))
            throw new CatalogError('Choose a WebVTT file with a valid header.')
        } finally {
          closeSync(fd)
        }
      }
      const hash = fingerprint(root, url)
      if (hash) related.set(url, hash)
    }
    for (const field of ['poster', 'transcript', 'captions'] as const) {
      const target = links?.[field]
      const resource = target ? updated[target] : undefined
      if (resource) for (const url of mediaUrls(resource)) checkResource(url, field === 'captions')
    }
    if (
      !remove &&
      type === 'subtitles' &&
      Object.values(updated).some((item) => item.accessibility?.captions === key)
    )
      checkResource(source, true)
    const before = locale === undefined ? group?.shared : group?.variants?.[locale]
    if (
      !remove &&
      required === !!previous?.marketRequired &&
      source === before &&
      !file &&
      JSON.stringify(links) === JSON.stringify(previous?.accessibility)
    )
      throw new CatalogError('This source is already set.')
    const digest = file ? undefined : fingerprint(root, source)
    const changes = [...(file ? [file] : []), { path, from, to }]
    const token = randomUUID()
    const batch = reviews.stage(token, 'Media · ' + key, changes)
    pending = {
      token,
      save() {
        data?.verify()
        verifyText()
        for (const [url, hash] of related)
          if (fingerprint(root, url) !== hash)
            throw new CatalogError('Linked media changed. Review again.')
        if (!file && digest !== fingerprint(root, source))
          throw new CatalogError('Source file changed. Review again.')
        batch.apply(() => commit(root, changes))
      },
    }
    return { token, source, before }
  }
  function apply(token: unknown) {
    if (!pending || token !== pending.token)
      throw new CatalogError('Media review expired. Preview again.')
    pending.save()
    pending = undefined
    return { changed: true }
  }
  function clip(source: unknown) {
    if (typeof source !== 'string' || !source.startsWith('/')) return {}
    const entry = Object.values(read().manifest).find(
      (item) =>
        (item.type === 'video' || item.type === 'audio') && mediaUrls(item).includes(source),
    )
    if (!entry) return {}
    try {
      const path = publicFile(root, source)
      if (lstatSync(path).size > 16 * 1024 * 1024) return {}
      const bytes = readFileSync(path)
      if (matchesClip(entry.type, bytes))
        return { type: entry.type, data: bytes.toString('base64') }
    } catch {
      /* Unavailable clips keep their source label. */
    }
    return {}
  }
  let baseline = new Map<string, string>()
  async function health(expected: unknown) {
    const snapshot = list()
    if (snapshot.revision !== expected)
      throw new CatalogError('Reload the library before scanning.')
    const { inspectMedia } = await import('./health')
    const catalog = new Map((rows?.() ?? []).map((row) => [row.key, row.values]))
    if (!rows && lookup)
      for (const { accessibility } of Object.values(parse(snapshot.manifest))) {
        const text = accessibility?.altKey ?? accessibility?.labelKey
        if (text)
          catalog.set(
            text,
            Object.fromEntries(locales.map((locale) => [locale, lookup(locale, text) ?? ''])),
          )
      }
    const { hashes, report } = await inspectMedia(root, locales, snapshot, baseline, catalog)
    if (JSON.stringify(snapshot) !== JSON.stringify(list()))
      throw new CatalogError('Media changed. Reload the library.')
    baseline = hashes
    return report
  }
  return { marketOptions, previewMarkets, preview, apply, list, thumbnail, clip, health }
}

export function rasterThumbnail(root: string, source: string) {
  try {
    const file = publicFile(root, source)
    if (lstatSync(file).size > 2 * 1024 * 1024) return {}
    const bytes = readFileSync(file)
    if (rasterImage(bytes)) return { data: bytes.toString('base64') }
  } catch {
    /* Unavailable images keep their type icon. */
  }
  return {}
}
