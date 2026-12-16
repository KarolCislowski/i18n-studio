import { validBasePath } from './urlPath'
import type { Strategy } from './resolveLanguage'

export type RouteRule = { path: string; scope: 'exact' | 'section' } & (
  { strategy: Strategy } | { strategy: 'fixed'; locale: string }
)

export function validRoutePath(path: string) {
  return path === '/' || (path.length > 0 && validBasePath(path))
}

export function matchRoute(rules: readonly RouteRule[], path: string) {
  if (!validRoutePath(path)) return
  let best: RouteRule | undefined
  for (const rule of rules) {
    if (rule.scope === 'exact') {
      if (rule.path === path) return rule
    } else if (
      (!best || rule.path.length > best.path.length) &&
      (rule.path === '/' || path === rule.path || path.startsWith(rule.path + '/'))
    ) {
      best = rule
    }
  }
  return best
}

export function ruleError(rules: readonly RouteRule[], locales: readonly string[]) {
  const seen = new Set<string>()
  for (const [index, rule] of rules.entries()) {
    if (!validRoutePath(rule.path))
      return (
        'Enter a path like /app for rule ' +
        (index + 1) +
        '. Leave out wildcards, queries and trailing slashes.'
      )
    const key = rule.scope + rule.path
    if (seen.has(key))
      return 'Duplicate rule for ' + rule.path + '. Change the scope or remove one rule.'
    seen.add(key)
    if (rule.strategy === 'fixed' && !locales.includes(rule.locale))
      return 'Select a supported language for rule ' + (index + 1) + '.'
  }
  return ''
}
