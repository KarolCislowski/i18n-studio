import { ruleError, type RouteRule } from '../../src/features/setup-wizard/routeRules'
import { sourceLabels } from '../../src/features/setup-wizard/routePreferences'
import type { SetupPolicy } from '../../src/features/setup-wizard/integrationPlan'
import type { UrlOptions } from '../../src/features/setup-wizard/urlPath'

export type MixedPolicy = SetupPolicy & UrlOptions & { routeRules: RouteRule[] }

function isRule(value: unknown): value is RouteRule {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const row = value as Record<string, unknown>
  if (typeof row.path !== 'string' || (row.scope !== 'section' && row.scope !== 'exact'))
    return false
  const keys = ['scope', 'strategy', 'path']
  if ('switcher' in row) {
    if (typeof row.switcher !== 'string' || !row.switcher) return false
    keys.push('switcher')
  }
  switch (row.strategy) {
    case 'fixed':
      if (typeof row.locale !== 'string') return false
      keys.push('locale')
      break
    case 'priority':
      if (
        !Array.isArray(row.sources) ||
        !row.sources.every(
          (item) =>
            typeof item === 'string' &&
            (Object.hasOwn(sourceLabels, item) || item.startsWith('custom:')),
        )
      )
        return false
      keys.push('sources')
      break
    case 'url':
    case 'browser':
    case 'profile':
      break
    default:
      return false
  }
  return Object.keys(row).every((key) => keys.includes(key))
}

export function validatedRules(input: unknown, locales: readonly string[]) {
  if (!Array.isArray(input) || !input.length || !input.every(isRule) || ruleError(input, locales))
    throw Error('Invalid route rules')
  return input
}
