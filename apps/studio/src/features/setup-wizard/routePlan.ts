import type { RouteInventory } from '../../../server/integrations/contracts'
import { excludedPath } from './proxyPlan'
import { publishingPlan } from './routePublishing'
import { pattern, RouteIndex } from './routeIndex'
import type { LanguagePolicy } from './resolveLanguage'
import { mount, translatedPath, prefixedPath, publicPath, type UrlPolicy } from './urlPath'

function describe(app: string, file: string) {
  const relative = file.slice(app.length + 1)
  const segments = relative.split('/')
  const handler = segments.pop()!.startsWith('route.')
  const visible = segments.filter((part) => !/^\([^()]+\)$/.test(part) && !part.startsWith('@'))
  const current = '/' + visible.join('/')
  const key = visible.map(pattern).join('/')
  return { relative, segments, handler, current, key, visible }
}

type Route = ReturnType<typeof describe> & { file: string }

function localizedConflicts(
  rows: Route[],
  policy: UrlPolicy,
  prefixes: Set<string>,
  occupied: RouteIndex,
  originals: RouteIndex,
) {
  const conflicts = new Map<string, string>()
  for (const locale of Object.keys(policy.slugs ?? {})) {
    const localized = rows
      .filter((row) => !row.handler)
      .map((row) => {
        const path = translatedPath(row.current, locale, policy)
        return { ...row, path, parts: path === '/' ? [] : path.slice(1).split('/') }
      })
    // Check both directions so every participant in an overlap needs review.
    for (const ordered of [localized, [...localized].reverse()]) {
      const seen = new RouteIndex()
      const changed = new RouteIndex()
      for (const { file, current, path, parts } of ordered) {
        const translated = current !== path
        const first = parts[0] ?? ''
        const bare =
          policy.prefix === 'domain' ||
          (policy.prefix === 'as-needed' && locale === policy.defaultLocale)
        if (translated && (excludedPath(parts) || prefixes.has(first.toLowerCase())))
          conflicts.set(
            file,
            'A translated segment uses a reserved address or language code at ' + path + '.',
          )
        const overlap =
          (translated ? seen : changed).overlap(parts) ??
          (translated && bare ? originals.overlap(parts) : undefined) ??
          (translated && policy.prefix !== 'domain' ? occupied.overlap(parts) : undefined)
        if (overlap) conflicts.set(file, 'The ' + locale + ' address overlaps ' + overlap + '.')
        if (translated) changed.add(parts, current)
        seen.add(parts, current)
      }
    }
  }
  return conflicts
}

export function routePlan(
  { app, files }: RouteInventory,
  policy: Pick<LanguagePolicy, 'locales'> & UrlPolicy,
) {
  const { locales, defaultLocale } = policy
  if (!app) return []
  const rows = files.map((file) => ({ file, ...describe(app, file) }))
  const counts = new Map<string, number>()
  const prefixes = new Set(locales.map((locale) => locale.toLowerCase()))
  const occupied = new RouteIndex()
  const originals = new RouteIndex()
  for (const { key, current, visible } of rows) {
    originals.add(visible, current)
    counts.set(key, (counts.get(key) ?? 0) + 1)
    const first = visible[0]
    if (!first) continue
    if (prefixes.has(first.toLowerCase()) || pattern(first) === '[]')
      occupied.add(visible.slice(1), current)
    else if (first.startsWith('[...') || first.startsWith('[[...'))
      occupied.add(['[[...]]'], current)
  }
  const conflicts = localizedConflicts(rows, policy, prefixes, occupied, originals)
  const planned = rows.map(
    ({ file, relative, current: source, key, segments, visible, handler }) => {
      const current = mount(source, policy.basePath)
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
      else if (excludedPath(visible))
        reason = 'Check this endpoint before adding a language prefix.'
      else if (conflicts.has(file)) reason = conflicts.get(file)!
      else if (policy.prefix !== 'domain') {
        const conflict = occupied.overlap(visible)
        if (conflict) reason = 'A prefixed address overlaps an existing route at ' + conflict + '.'
      }
      if (reason)
        return { file, current, action: 'review', target: null, destination: null, reason } as const
      const defaultTarget = publicPath(source, defaultLocale, policy)
      const custom = policy.prefix === 'domain' || !!policy.slugs
      return {
        file,
        current,
        action: 'prefix',
        target: custom ? null : mount(prefixedPath(source, '[locale]'), policy.basePath),
        ...(custom
          ? {
              targets: Object.fromEntries(
                locales.map((locale) => [locale, publicPath(source, locale, policy)]),
              ),
            }
          : {}),
        defaultTarget,
        defaultRedirect:
          policy.prefix === 'as-needed'
            ? {
                from: mount(
                  prefixedPath(translatedPath(source, defaultLocale, policy), defaultLocale),
                  policy.basePath,
                ),
                to: defaultTarget,
              }
            : null,
        destination: app + '/[locale]/' + relative,
        reason:
          policy.prefix === 'domain'
            ? 'Use the language domain and rewrite internally to the locale directory.'
            : policy.prefix === 'as-needed'
              ? 'Use an unprefixed default address. Rewrite it internally to the locale directory.'
              : 'Include every supported language, including the default.',
      } as const
    },
  )

  const publishing = publishingPlan(
    planned.flatMap((page) => {
      if (page.action !== 'prefix') return []
      const addresses =
        page.targets ??
        Object.fromEntries(
          locales.map((locale) => [
            locale,
            locale === defaultLocale
              ? page.defaultTarget
              : page.target!.replace('[locale]', locale),
          ]),
        )
      return [{ page, addresses }]
    }),
    policy,
  )
  return planned.map((page) => {
    if (page.action !== 'prefix') return page
    const details = publishing.get(page.file)!
    return {
      ...page,
      ...details,
      defaultRedirect: details.redirectWarning ? null : page.defaultRedirect,
    }
  })
}
