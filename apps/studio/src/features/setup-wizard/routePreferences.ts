import { resolveLanguage, type LanguagePolicy } from './resolveLanguage'

export const sourceLabels = {
  tenant: 'Organization language',
  profile: 'User profile',
  cookie: 'Remembered language',
  browser: 'Browser languages',
}
export type Source = keyof typeof sourceLabels | `custom:${string}`
export function isCustom(source: string): source is `custom:${string}` {
  return source.startsWith('custom:')
}

export function sourceTitle(source: Source) {
  return isCustom(source) ? source.slice(7) : sourceLabels[source]
}

export function customName(source: Source) {
  return isCustom(source) ? sourceTitle(source) : undefined
}

export type Visit = Parameters<typeof resolveLanguage>[1] & {
  tenant?: string
  custom?: Record<string, string>
}
function candidate(source: Source, visit: Visit) {
  if (isCustom(source)) {
    const name = sourceTitle(source)
    return visit.custom && Object.hasOwn(visit.custom, name) ? visit.custom[name] : undefined
  }
  if (source === 'profile' && !visit.signedIn) return
  return visit[source]
}

export function resolvePriority(policy: LanguagePolicy, sources: readonly Source[], visit: Visit) {
  for (const source of sources) {
    const value = candidate(source, visit)
    if (typeof value !== 'string' || !value) continue
    // Resolve each candidate alone so an implicit fallback cannot outrank the next source.
    const match = resolveLanguage(
      { ...policy, strategy: 'browser' },
      source === 'browser' ? { browser: value } : { cookie: value },
    )
    if (match.source !== 'default') return { source, locale: match.locale }
  }
  return { source: 'default', locale: policy.defaultLocale } as const
}
