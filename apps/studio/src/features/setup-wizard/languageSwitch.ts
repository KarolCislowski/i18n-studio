import type { LanguagePolicy } from './resolveLanguage'
import { resolvePriority, type Source, type Visit } from './routePreferences'
import type { RouteRule } from './routeRules'

export const switchLabels = {
  adaptive: 'Profile when signed in, device for guests',
  profile: 'Profile only',
  device: 'This device only',
  url: 'Change the address only',
}
export type SwitchMode = keyof typeof switchLabels

function preferences(rule: RouteRule): Source[] {
  if (rule.strategy === 'priority') return rule.sources
  if (rule.strategy === 'profile') return ['profile', 'cookie', 'browser']
  if (rule.strategy === 'browser') return ['cookie', 'browser']
  return []
}

export function switchOptions(rule: RouteRule): SwitchMode[] {
  if (rule.strategy === 'url') return ['url']
  const sources = preferences(rule)
  const device = sources.includes('cookie')
  if (sources.includes('profile')) return device ? ['adaptive', 'profile', 'device'] : ['profile']
  return device ? ['device'] : []
}

export function switchDecision(
  policy: LanguagePolicy,
  rule: RouteRule,
  visit: Visit,
  locale: string,
) {
  const mode = rule.switcher
  if (!mode || !switchOptions(rule).includes(mode)) return { blocked: 'unavailable' } as const
  if (!policy.locales.includes(locale)) return { blocked: 'unsupported' } as const
  if (mode === 'url') {
    if (policy.prefix === 'domain') {
      const domain = policy.domains?.[locale]
      if (!domain) return { blocked: 'unavailable' } as const
      return { target: 'url', patch: { domain } } as const
    }
    const prefix = policy.prefix === 'as-needed' && locale === policy.defaultLocale ? '' : locale
    return { target: 'url', patch: { prefix } } as const
  }
  if (mode === 'profile' && !visit.signedIn) return { blocked: 'signedOut' } as const
  const profile = mode === 'profile' || (mode === 'adaptive' && visit.signedIn)
  const patch = profile ? { profile: locale } : { cookie: locale }
  const { source } = resolvePriority(policy, preferences(rule), { ...visit, ...patch })
  if (source !== (profile ? 'profile' : 'cookie')) return { blocked: 'conflict', source } as const
  return { target: profile ? 'profile' : 'device', patch } as const
}
