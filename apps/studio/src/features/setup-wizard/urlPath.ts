import type { LanguagePolicy } from './resolveLanguage'

export type UrlOptions = {
  basePath?: string
  siteDomain?: string
  slugs?: Record<string, Record<string, string>>
}
export type UrlPolicy = Pick<LanguagePolicy, 'defaultLocale' | 'prefix' | 'domains'> & UrlOptions

export function validSegment(segment: string) {
  return /^[\p{L}\p{M}\p{N}_.~-]+$/u.test(segment) && segment !== '.' && segment !== '..'
}

export function validBasePath(path: string) {
  return !path || (path.startsWith('/') && path.slice(1).split('/').every(validSegment))
}

export function mount(path: string, basePath = '') {
  return path === '/' ? basePath || '/' : basePath + path
}

export function prefixedPath(path: string, locale: string) {
  return mount(path, '/' + locale)
}

export function translatedPath(path: string, locale: string, policy: UrlOptions) {
  const map = policy.slugs?.[locale]
  if (!map) return path
  return path
    .split('/')
    .map((segment) =>
      validSegment(segment) && Object.hasOwn(map, segment) ? map[segment] : segment,
    )
    .join('/')
}

export function publicPath(path: string, locale: string, policy: UrlPolicy) {
  const translated = translatedPath(path, locale, policy)
  if (policy.prefix === 'domain') {
    const host = policy.domains?.[locale]
    return (host ? 'https://' + host : '') + mount(translated, policy.basePath)
  }
  const bare = policy.prefix === 'as-needed' && locale === policy.defaultLocale
  return mount(bare ? translated : prefixedPath(translated, locale), policy.basePath)
}
