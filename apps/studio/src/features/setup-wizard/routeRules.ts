import { switchOptions, type SwitchMode } from './languageSwitch'
import type { Source } from './routePreferences'
import { validBasePath } from './urlPath'
import type { Strategy } from './resolveLanguage'

export type RouteRule = { path: string; scope: 'exact' | 'section'; switcher?: SwitchMode } & (
  | { strategy: Strategy }
  | { strategy: 'fixed'; locale: string }
  | { strategy: 'priority'; sources: Source[] }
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
    if (rule.strategy === 'priority') {
      const { sources } = rule
      if (!sources.length) return 'Add a language source for rule ' + (index + 1) + '.'
      if (
        sources.some(
          (source) =>
            source.startsWith('custom:') && !/^custom:[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(source),
        )
      )
        return (
          'Name each custom source in rule ' +
          (index + 1) +
          '. Start with a letter and use up to 64 letters, numbers, underscores or hyphens.'
        )
      if (new Set(sources).size !== sources.length)
        return 'Remove duplicate sources in rule ' + (index + 1) + '.'
    }
    if (rule.switcher && !switchOptions(rule).includes(rule.switcher))
      return (
        'Change the language switcher for rule ' + (index + 1) + ' or restore its required sources.'
      )
    if (rule.strategy === 'fixed' && !locales.includes(rule.locale))
      return 'Select a supported language for rule ' + (index + 1) + '.'
  }
  return ''
}

export function usesProfile(rules: readonly RouteRule[]) {
  return rules.some(
    (rule) =>
      rule.strategy === 'profile' ||
      (rule.strategy === 'priority' && rule.sources.includes('profile')),
  )
}
