import type { PrefixPolicy } from './resolveLanguage'
import { validBasePath, validSegment } from './urlPath'

type Segment = { source: string; values: Record<string, string> }
export type UrlDraft = {
  prefix: PrefixPolicy
  basePath: string
  siteDomain?: string
  domains: Record<string, string>
  segments: Segment[]
}

function validDomain(host: string) {
  return (
    host.length <= 253 &&
    host.includes('.') &&
    /[a-z]/.test(host.split('.').at(-1) ?? '') &&
    host.split('.').every((part) => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(part))
  )
}

export function urlPlan(
  { prefix, basePath, domains, segments, siteDomain }: UrlDraft,
  locales: string[],
) {
  const errors = new Set<string>()
  if (!validBasePath(basePath))
    errors.add('Enter a base path like /store without a trailing slash, or leave it empty.')
  const host = prefix === 'domain' ? '' : siteDomain?.trim().toLowerCase()
  if (host && !validDomain(host))
    errors.add('Enter a site domain without a protocol, port or path.')
  const hosts = Object.fromEntries(
    locales.map((locale) => [locale, (domains[locale] ?? '').trim().toLowerCase()]),
  )
  if (
    prefix === 'domain' &&
    (!Object.values(hosts).every(validDomain) ||
      new Set(Object.values(hosts)).size !== locales.length)
  )
    errors.add('Enter a unique domain for each language without a protocol, port or path.')
  if (new Set(segments.map((row) => row.source)).size !== segments.length)
    errors.add('Each original segment must be unique.')
  const slugs: Record<string, Record<string, string>> = {}
  for (const { source, values } of segments) {
    if (!validSegment(source))
      errors.add('Enter one original segment per row without slashes or parameters.')
    for (const locale of locales) {
      const value = values[locale]
      if (!value || value === source) continue
      if (!validSegment(value))
        errors.add('Use a single translated segment without slashes or parameters.')
      slugs[locale] = { ...slugs[locale], [source]: value }
    }
  }
  return {
    error: [...errors].join(' '),
    options: {
      prefix,
      ...(host ? { siteDomain: host } : {}),
      ...(basePath ? { basePath } : {}),
      ...(prefix === 'domain' ? { domains: hosts } : {}),
      ...(Object.keys(slugs).length ? { slugs } : {}),
    },
  }
}
