import type { RouteInventory } from '../../../server/setup/routes'
import { pattern, RouteIndex } from './routeIndex'
import type { LanguagePolicy } from './resolveLanguage'
import { prefixedPath, publicPath } from './urlPath'

function describe(app: string, file: string) {
  const relative = file.slice(app.length + 1)
  const segments = relative.split('/')
  const handler = segments.pop()!.startsWith('route.')
  const visible = segments.filter((part) => !/^\([^()]+\)$/.test(part) && !part.startsWith('@'))
  const current = '/' + visible.join('/')
  const key = visible.map(pattern).join('/')
  return { relative, segments, handler, current, key, visible }
}

export function routePlan(
  { app, files }: RouteInventory,
  policy: Pick<LanguagePolicy, 'locales' | 'defaultLocale' | 'prefix'>,
) {
  const { locales, defaultLocale } = policy
  if (!app) return []
  const rows = files.map((file) => ({ file, ...describe(app, file) }))
  const counts = new Map<string, number>()
  const prefixes = new Set(locales.map((locale) => locale.toLowerCase()))
  const occupied = new RouteIndex()
  for (const { key, current, visible } of rows) {
    counts.set(key, (counts.get(key) ?? 0) + 1)
    const first = visible[0]
    if (!first) continue
    if (prefixes.has(first.toLowerCase()) || pattern(first) === '[]')
      occupied.add(visible.slice(1), current)
    else if (first.startsWith('[...') || first.startsWith('[[...'))
      occupied.add(['[[...]]'], current)
  }
  return rows.map(({ file, relative, current, key, segments, visible, handler }) => {
    const first = visible[0] ?? ''
    let reason = ''
    if (segments.some((part) => part.startsWith('@') || /^\(\.+\)/.test(part)))
      reason = 'Check parallel or intercepted routes together with their parent layout.'
    else if (counts.get(key)! > 1) reason = 'Multiple route files share this URL pattern.'
    else if (handler)
      return {
        file,
        current,
        action: 'keep',
        target: current,
        destination: file,
        reason: 'Keep route handlers outside language routing.',
      } as const
    else if (first.startsWith('['))
      reason = 'A dynamic first segment may already handle languages or capture a prefix.'
    else if (prefixes.has(first.toLowerCase()))
      reason = 'The first segment already matches a supported language.'
    else if (visible.some((part) => ['[locale]', '[...locale]', '[[...locale]]'].includes(part)))
      reason = 'The locale parameter is already used.'
    else if (['api', 'webhooks', '_next'].includes(first))
      reason = 'Check this endpoint before adding a language prefix.'
    else {
      const conflict = occupied.overlap(visible)
      if (conflict) reason = 'A prefixed address overlaps an existing route at ' + conflict + '.'
    }
    if (reason)
      return { file, current, action: 'review', target: null, destination: null, reason } as const
    const defaultTarget = publicPath(current, defaultLocale, policy)
    return {
      file,
      current,
      action: 'prefix',
      target: prefixedPath(current, '[locale]'),
      defaultTarget,
      defaultRedirect:
        policy.prefix === 'as-needed'
          ? { from: prefixedPath(current, defaultLocale), to: defaultTarget }
          : null,
      destination: app + '/[locale]/' + relative,
      reason:
        policy.prefix === 'as-needed'
          ? 'Keep the default language at the original address. Rewrite it internally to the locale directory.'
          : 'Include every supported language, including the default.',
    } as const
  })
}
