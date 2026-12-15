import { RouteIndex } from './routeIndex'
import type { UrlPolicy } from './urlPath'

type Policy = UrlPolicy & { locales: readonly string[] }
type Addresses = Record<string, string>
type Redirect =
  { from: string; status: 308; to: string } | { from: string; status: 307; byLocale: Addresses }
type Page = { file: string; current: string; defaultRedirect: { from: string; to: string } | null }

function absolute(path: string, policy: Policy) {
  return policy.prefix === 'domain' ? path : 'https://' + policy.siteDomain + path
}

function legacyRedirects(page: Page, addresses: Addresses, policy: Policy) {
  const rules: Redirect[] = []
  function permanent(from: string, to: string) {
    if (from !== to) rules.push({ from, to, status: 308 })
  }
  if (policy.prefix === 'domain') {
    for (const locale of policy.locales)
      permanent('https://' + policy.domains?.[locale] + page.current, addresses[locale]!)
  } else if (page.defaultRedirect) {
    permanent(page.current, page.defaultRedirect.to)
    permanent(page.defaultRedirect.from, page.defaultRedirect.to)
  } else rules.push({ from: page.current, status: 307, byLocale: addresses })
  return rules
}

function segments(address: string) {
  return address.split('/').filter(Boolean)
}

// Every redirect must terminate at a public address. Never accept a public address as a source.
export function publishingPlan(pages: { page: Page; addresses: Addresses }[], policy: Policy) {
  const publicUrls = new RouteIndex()
  const drafts = pages.map(({ page, addresses }) => {
    for (const path of Object.values(addresses)) publicUrls.add(segments(path), path)
    const canonical = Object.fromEntries(
      policy.locales.map((locale) => [locale, absolute(addresses[locale]!, policy)]),
    )
    const seo =
      policy.siteDomain || policy.prefix === 'domain'
        ? { canonical, hreflang: { ...canonical, 'x-default': canonical[policy.defaultLocale]! } }
        : null
    return { page, seo, redirects: legacyRedirects(page, addresses, policy) }
  })
  const conflicts = new Set<string>()
  for (const ordered of [drafts, [...drafts].reverse()]) {
    const sources = new RouteIndex()
    for (const { page, redirects } of ordered) {
      for (const { from } of redirects) {
        const parts = segments(from)
        if (publicUrls.overlap(parts) || sources.overlap(parts)) conflicts.add(page.file)
        sources.add(parts, from)
      }
    }
  }
  return new Map(
    drafts.map(({ page, seo, redirects }) => {
      const blocked = conflicts.has(page.file)
      return [
        page.file,
        {
          seo,
          redirects: blocked ? [] : redirects,
          redirectWarning: blocked
            ? 'A redirect source overlaps a public address or another redirect. Review these rules manually.'
            : null,
        },
      ]
    }),
  )
}
