import { fallbackChain } from '../../shared/fallbacks'

export type MediaType = 'image' | 'video' | 'audio' | 'document' | 'subtitles'
export type MediaEntry = { type: MediaType } & (
  | { shared: string; variants?: never }
  | { variants: Readonly<Record<string, string>>; shared?: never }
)
export type MediaManifest = Readonly<Record<string, MediaEntry>>
export type MediaResolution =
  | { status: 'missing' }
  | { status: 'shared'; src: string }
  | { status: 'exact' | 'fallback'; locale: string; src: string }

export function resolveMedia(
  manifest: MediaManifest,
  key: string,
  locale: string,
  fallbacks: Readonly<Record<string, string>> = {},
): MediaResolution {
  const entry = Object.hasOwn(manifest, key) ? manifest[key] : undefined
  if (!entry) return { status: 'missing' }
  if (entry.shared !== undefined) return { status: 'shared', src: entry.shared }
  for (const candidate of fallbackChain(locale, fallbacks)) {
    if (!Object.hasOwn(entry.variants, candidate)) continue
    const src = entry.variants[candidate]
    if (src !== undefined)
      return { status: candidate === locale ? 'exact' : 'fallback', locale: candidate, src }
  }
  return { status: 'missing' }
}
