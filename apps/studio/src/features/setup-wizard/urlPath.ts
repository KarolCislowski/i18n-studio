import type { LanguagePolicy } from './resolveLanguage'

export function prefixedPath(path: string, locale: string) {
  return '/' + locale + (path === '/' ? '' : path)
}

export function publicPath(
  path: string,
  locale: string,
  policy: Pick<LanguagePolicy, 'defaultLocale' | 'prefix'>,
) {
  return policy.prefix === 'as-needed' && locale === policy.defaultLocale
    ? path
    : prefixedPath(path, locale)
}
