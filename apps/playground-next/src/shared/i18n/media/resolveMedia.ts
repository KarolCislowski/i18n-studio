import manifest from './manifest.json'
import fallbacks from './fallbacks.json'
import markets from './markets.json'

type Fallbacks = Readonly<Record<string, string>>
export function fallbackChain(locale: string, links: Fallbacks) {
  const path: string[] = []
  let current = locale
  while (current) {
    if (path.includes(current)) throw Error('Fallback cycle: ' + [...path, current].join(' → '))
    path.push(current)
    if (!Object.hasOwn(links, current)) break
    current = links[current]!
  }
  return path
}



export type MediaType = 'image' | 'video' | 'audio' | 'document' | 'subtitles'
export type MediaAccessibility = {
  altKey?: string
  decorative?: boolean
  labelKey?: string
  poster?: string
  captions?: string
  transcript?: string
}
export type MediaSources =
  | { shared: string; variants?: never }
  | { variants: Readonly<Record<string, string>>; shared?: never }
type Markets = Readonly<Record<string, MediaSources>>
export type MediaEntry = { type: MediaType; accessibility?: MediaAccessibility } & (
  | (MediaSources & { markets?: Markets; marketRequired?: boolean })
  | { markets: Markets; marketRequired: true; shared?: never; variants?: never }
)
export function validMarket(id: string) {
  return /^[a-z][a-z0-9-]{0,62}$/.test(id) && id !== 'constructor' && id !== 'prototype'
}
export type MediaMarket = { id: string; name: string }

export function parseMarkets(value: unknown): MediaMarket[] {
  if (!Array.isArray(value)) throw Error('Expected a list of media markets.')
  const ids = new Set<string>()
  return value.map((item: unknown) => {
    if (
      !item ||
      typeof item !== 'object' ||
      !('id' in item) ||
      !('name' in item) ||
      Object.keys(item).length !== 2 ||
      typeof item.id !== 'string' ||
      !validMarket(item.id) ||
      ids.has(item.id) ||
      typeof item.name !== 'string' ||
      !item.name ||
      item.name.trim() !== item.name ||
      item.name.length > 100 ||
      /[\p{Cc}]/u.test(item.name)
    )
      throw Error('Use unique market IDs and nonempty display names up to 100 characters.')
    ids.add(item.id)
    return { id: item.id, name: item.name }
  })
}

export type MediaManifest = Readonly<Record<string, MediaEntry>>
type MediaOrigin = { src: string; market?: string; marketFallback?: 'unlisted' | 'unavailable' }
export type MediaResolution =
  | { status: 'missing' }
  | (MediaOrigin & { status: 'shared' })
  | (MediaOrigin & { status: 'exact' | 'fallback'; locale: string })

export function validSource(value: unknown): value is string {
  if (typeof value !== 'string') return false
  if (/[\s\\\p{Cc}]/u.test(value)) return false
  if (/^https:\/\//i.test(value)) {
    const authority = value.slice('https://'.length).split(/[/?#]/, 1)[0]
    return Boolean(authority && !authority.includes('@') && URL.canParse(value))
  }
  if (!value.startsWith('/')) return false
  const path = value.split(/[?#]/, 1)[0]
  if (!path) return false
  try {
    return path
      .slice(1)
      .split('/')
      .every((segment) => {
        const decoded = decodeURIComponent(segment)
        return (
          decoded !== '' &&
          decoded !== '.' &&
          decoded !== '..' &&
          !/[/\\\p{Cc}]|%[0-9a-f]{2}/iu.test(decoded)
        )
      })
  } catch {
    return false
  }
}

// JSON imports widen the media type to string. Lookup only needs the source fields.
type SourceEntry = Pick<MediaEntry, 'shared' | 'variants' | 'markets' | 'marketRequired'>

export function resolveMedia(
  manifest: Readonly<Record<string, SourceEntry>>,
  key: string,
  locale: string,
  fallbacks: Readonly<Record<string, string>> = {},
  market?: string,
): MediaResolution {
  const entry = Object.hasOwn(manifest, key) ? manifest[key] : undefined
  if (!entry) return { status: 'missing' }
  const sources =
    market && validMarket(market) && entry.markets && Object.hasOwn(entry.markets, market)
      ? entry.markets[market]
      : undefined
  if (market && sources) {
    const result = lookup(sources, locale, fallbacks)
    if (result.status !== 'missing') return { ...result, market }
  }
  if (entry.marketRequired) return { status: 'missing' }
  const global = lookup(entry, locale, fallbacks)
  if (!market || !entry.markets || global.status === 'missing') return global
  return { ...global, marketFallback: sources ? 'unavailable' : 'unlisted' }
}

function lookup(
  entry: Pick<SourceEntry, 'shared' | 'variants'>,
  locale: string,
  fallbacks: Readonly<Record<string, string>>,
): MediaResolution {
  if (entry.shared !== undefined)
    return entry.variants === undefined && validSource(entry.shared)
      ? { status: 'shared', src: entry.shared }
      : { status: 'missing' }
  if (!entry.variants) return { status: 'missing' }
  for (const candidate of fallbackChain(locale, fallbacks)) {
    if (!Object.hasOwn(entry.variants, candidate)) continue
    const src = entry.variants[candidate]
    if (validSource(src))
      return { status: candidate === locale ? 'exact' : 'fallback', locale: candidate, src }
  }
  return { status: 'missing' }
}

export function resolveMediaDetails(
  manifest: Readonly<Record<string, SourceEntry & { accessibility?: MediaAccessibility }>>,
  key: string,
  locale: string,
  fallbacks: Readonly<Record<string, string>> = {},
  market?: string,
) {
  const links = Object.hasOwn(manifest, key) ? manifest[key]?.accessibility : undefined
  const details: {
    altKey?: string
    decorative?: boolean
    labelKey?: string
    poster?: string
    captions?: { src: string; srcLang: string }
    transcript?: string
  } = {}
  if (!links) return details
  const parent = resolveMedia(manifest, key, locale, fallbacks, market)
  if (parent.status === 'missing' && manifest[key]?.markets) return details
  const scope = parent.status === 'missing' ? undefined : parent.market
  if (links.decorative === true) details.decorative = true
  else if (links.altKey) details.altKey = links.altKey
  if (links.labelKey) details.labelKey = links.labelKey
  for (const field of ['poster', 'transcript', 'captions'] as const) {
    const target = links[field]
    if (!target) continue
    const result = resolveMedia(manifest, target, locale, fallbacks, scope)
    if (result.status === 'missing' || result.market !== scope) continue
    if (field === 'captions') {
      if (result.status !== 'shared') details.captions = { src: result.src, srcLang: result.locale }
    } else details[field] = result.src
  }
  return details
}

export type MediaKey = keyof typeof manifest

const marketIds = new Set(parseMarkets(markets).map(({ id }) => id))

export function localizedMedia(locale: string, market?: string) {
  const selected = market && marketIds.has(market) ? market : undefined
  const lookup = (key: MediaKey): string | undefined => {
    const result = resolveMedia(manifest, key, locale, fallbacks, selected)
    return result.status === 'missing' ? undefined : result.src
  }
  return Object.assign(lookup, {details: (key: MediaKey) => resolveMediaDetails(manifest, key, locale, fallbacks, selected)})
}
