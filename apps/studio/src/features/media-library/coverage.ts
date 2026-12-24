import {
  parseMarkets,
  type MediaMarket,
  mediaUrls,
  parseMediaManifest,
  resolveMedia,
  type MediaManifest,
} from '../media'
import { record } from '../../shared/metadata'

export type Snapshot = {
  markets?: MediaMarket[]
  manifest: MediaManifest
  fallbacks: Record<string, string>
  revision: string
}
export function readLibrary(data: unknown): Snapshot {
  if (
    !record(data) ||
    typeof data.manifest !== 'string' ||
    typeof data.revision !== 'string' ||
    !record(data.fallbacks)
  )
    throw Error('Invalid media library response.')
  const fallbacks: Record<string, string> = {}
  for (const [code, target] of Object.entries(data.fallbacks)) {
    if (typeof target !== 'string') throw Error('Invalid media fallback.')
    fallbacks[code] = target
  }
  return {
    ...(data.markets !== undefined && { markets: parseMarkets(data.markets) }),
    manifest: parseMediaManifest(data.manifest),
    fallbacks,
    revision: data.revision,
  }
}
export const emptyFilter = { query: '', locale: '', type: '', status: '' }
export function libraryRows(
  { manifest, fallbacks }: Snapshot,
  locales: string[],
  filter: typeof emptyFilter,
) {
  const query = filter.query.trim().toLowerCase()
  const codes = filter.locale ? [filter.locale] : locales
  return Object.entries(manifest).flatMap(([key, entry]) => {
    if (filter.type && entry.type !== filter.type) return []
    const sources = mediaUrls(entry)
    if (query && ![key, ...sources].some((value) => value.toLowerCase().includes(query))) return []
    const cells = codes.map((locale) => ({
      locale,
      resolution: resolveMedia(manifest, key, locale, fallbacks),
    }))
    if (filter.status && !cells.some((cell) => cell.resolution.status === filter.status)) return []
    return [{ key, entry, cells }]
  })
}
