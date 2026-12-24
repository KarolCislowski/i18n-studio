import { resolveMedia, resolveMediaDetails, type MediaResolution } from '../media'
import type { Snapshot } from './coverage'

export const labels = {
  exact: 'Exact',
  shared: 'Shared',
  fallback: 'Language fallback',
  global: 'Global fallback',
  missing: 'Missing',
}
function describe(result: MediaResolution) {
  if (result.status === 'missing') return 'Add a matching variant.'
  const origin = result.market ?? 'Global'
  const language = result.status === 'shared' ? 'all languages' : result.locale
  const reason =
    result.marketFallback === 'unlisted'
      ? ' · no override'
      : result.marketFallback === 'unavailable'
        ? ' · no matching language'
        : ''
  return origin + ' · ' + language + reason
}

export function marketCoverage({ manifest, fallbacks }: Snapshot, locale: string, market: string) {
  const counts = { exact: 0, shared: 0, fallback: 0, global: 0, missing: 0 }
  let excluded = 0
  const rows = Object.entries(manifest).flatMap(([key, entry]) => {
    if (!market && entry.marketRequired) {
      excluded++
      return []
    }
    const result = resolveMedia(manifest, key, locale, fallbacks, market)
    const status =
      result.status !== 'missing' && result.marketFallback ? ('global' as const) : result.status
    counts[status]++
    const missingLinks: string[] = []
    if (result.status !== 'missing' && entry.accessibility) {
      const details = resolveMediaDetails(manifest, key, locale, fallbacks, market)
      for (const field of ['poster', 'captions', 'transcript'] as const) {
        const target = entry.accessibility[field]
        if (target && !details[field]) missingLinks.push(field + ' · ' + target)
      }
    }
    return [
      {
        key,
        status,
        required: !!entry.marketRequired,
        source: result.status === 'missing' ? '' : result.src,
        detail: describe(result),
        missingLinks,
      },
    ]
  })
  return { counts, rows, excluded }
}
