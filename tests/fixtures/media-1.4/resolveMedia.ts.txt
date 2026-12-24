import manifest from './manifest.json'
import fallbacks from './fallbacks.json'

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
export type MediaEntry = { type: MediaType; accessibility?: MediaAccessibility } & (
  | { shared: string; variants?: never }
  | { variants: Readonly<Record<string, string>>; shared?: never }
)
export type MediaManifest = Readonly<Record<string, MediaEntry>>
export type MediaResolution =
  | { status: 'missing' }
  | { status: 'shared'; src: string }
  | { status: 'exact' | 'fallback'; locale: string; src: string }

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
type SourceEntry = Pick<MediaEntry, 'shared' | 'variants'>

export function resolveMedia(
  manifest: Readonly<Record<string, SourceEntry>>,
  key: string,
  locale: string,
  fallbacks: Readonly<Record<string, string>> = {},
): MediaResolution {
  const entry = Object.hasOwn(manifest, key) ? manifest[key] : undefined
  if (!entry) return { status: 'missing' }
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
  if (links.decorative === true) details.decorative = true
  else if (links.altKey) details.altKey = links.altKey
  if (links.labelKey) details.labelKey = links.labelKey
  for (const field of ['poster', 'transcript', 'captions'] as const) {
    const target = links[field]
    if (!target) continue
    const result = resolveMedia(manifest, target, locale, fallbacks)
    if (result.status === 'missing') continue
    if (field === 'captions') {
      if (result.status !== 'shared') details.captions = { src: result.src, srcLang: result.locale }
    } else details[field] = result.src
  }
  return details
}

export type MediaKey = keyof typeof manifest

export function localizedMedia(locale: string) {
  const lookup = (key: MediaKey): string | undefined => {
    const result = resolveMedia(manifest, key, locale, fallbacks)
    return result.status === 'missing' ? undefined : result.src
  }
  return Object.assign(lookup, {details: (key: MediaKey) => resolveMediaDetails(manifest, key, locale, fallbacks)})
}
