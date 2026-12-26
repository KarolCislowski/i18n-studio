import { mediaUrls, resolveMedia, resolveMediaDetails } from '../media'
import type { Snapshot } from '../media-library'
import type { MediaTarget } from './target'

export type SourceEdit = { initialKey: string; locale: string; initialMarket: string }

export function inspectedSources({ manifest, fallbacks, markets }: Snapshot, target: MediaTarget) {
  const { market, locale, source, type } = target
  const matches = []
  const other: string[] = []
  for (const [key, entry] of Object.entries(manifest)) {
    if (entry.type !== type || !source || !mediaUrls(entry).includes(source)) continue
    const result = resolveMedia(manifest, key, locale, fallbacks, market)
    if (result.status === 'missing' || result.src !== source) {
      other.push(key)
      continue
    }
    const scope = result.market ?? ''
    const details = resolveMediaDetails(manifest, key, locale, fallbacks, market)
    const editable = !scope || markets?.some((item) => item.id === scope)
    const edit = (initialKey: string, language: string): SourceEdit => ({
      initialKey,
      locale: language,
      initialMarket: scope,
    })
    const links = (['poster', 'captions', 'transcript'] as const).flatMap((field) => {
      const name = entry.accessibility?.[field]
      if (!name) return []
      const value = details[field]
      const url = typeof value === 'string' ? value : value?.src
      const linked = resolveMedia(manifest, name, locale, fallbacks, scope)
      return [
        {
          field,
          name,
          url,
          editor:
            editable && url && linked.status !== 'missing'
              ? edit(name, linked.status === 'shared' ? locale : linked.locale)
              : undefined,
        },
      ]
    })
    matches.push({
      key,
      result,
      details,
      links,
      editor: editable ? edit(key, result.status === 'shared' ? locale : result.locale) : undefined,
    })
  }
  return { matches, other }
}
