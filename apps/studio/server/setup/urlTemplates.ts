import type { Launch } from '../../src/features/setup-wizard/launch'
import {
  liveConfig,
  previewElement,
  previewLayout,
  previewLoader,
  fallbackRuntime,
  productionFallback,
  routePreviewOverride,
} from '../../src/features/setup-wizard/livePreview'
import { catalogLoaders } from '../../src/features/setup-wizard/catalogPlan'
import { pluginSource } from '../../src/features/setup-wizard/integrationPlan'
import type { PrefixPolicy } from '../../src/features/setup-wizard/resolveLanguage'

export type PrefixSetup = {
  lifecycle?: import('../../src/features/setup-wizard/catalogPlan').CatalogPlan['lifecycle']
  strategy: 'url'
  livePreview?: true
  launch?: Launch
  viewPaths?: string[]
  locales: string[]
  defaultLocale: string
  prefix: Exclude<PrefixPolicy, 'domain'>
  basePath?: string
  features?: readonly string[]
  siteDomain?: string
}

export function urlConfig(
  directory: string,
  policy: Pick<PrefixSetup, 'basePath' | 'livePreview'>,
  legacy = false,
) {
  const options =
    legacy && !policy.livePreview
      ? JSON.stringify({ basePath: policy.basePath })
      : `{
  ${policy.livePreview ? 'turbopack: { rules: studioRules() },\n  ' : ''}${policy.basePath ? 'basePath: ' + JSON.stringify(policy.basePath) + ',\n  ' : ''}skipProxyUrlNormalize: process.env.I18N_LOCAL_IPV4 === '1',
}`
  return (
    (policy.livePreview ? liveConfig : '') +
    pluginSource(directory) +
    '\n\nexport default withNextIntl(' +
    options +
    ')\n'
  )
}

export function urlRequest(policy: PrefixSetup) {
  return `${policy.livePreview ? "import { cache } from 'react'\n" : ''}import { getRequestConfig } from 'next-intl/server'

${fallbackRuntime(policy)}const policy = ${JSON.stringify(policy, null, 2)} as const

const catalogs = {
${catalogLoaders(policy)}
}

${policy.livePreview ? previewLoader(true, policy) + '\n' : ''}export default getRequestConfig(async ({requestLocale}) => {
  const requested = await requestLocale
  const locale = requested && Object.hasOwn(catalogs, requested) ? requested : policy.defaultLocale
${policy.livePreview ? routePreviewOverride(true, !!policy.lifecycle?.fallbacks) : ''}${
    policy.lifecycle?.fallbacks
      ? productionFallback
      : `  const load = catalogs[locale as keyof typeof catalogs]
  return {locale, messages: (await load()).default}`
  }
})
`
}

export function routingSource(policy: PrefixSetup) {
  return `import { defineRouting } from 'next-intl/routing'

export const routing = defineRouting(${JSON.stringify(
    {
      locales: policy.locales,
      defaultLocale: policy.defaultLocale,
      localePrefix: policy.prefix,
      ...(policy.siteDomain ? { alternateLinks: false } : {}),
      localeDetection: policy.prefix === 'always',
      localeCookie: policy.prefix === 'always',
    },
    null,
    2,
  )})
`
}

export function localeParts(live = false) {
  const language = live ? 'effective' : 'locale'
  const imports = `import { hasLocale, NextIntlClientProvider } from 'next-intl'
import { setRequestLocale } from 'next-intl/server'
import { notFound } from 'next/navigation'
import { routing } from '../../shared/i18n/routing'

export function generateStaticParams() {
  return routing.locales.map(locale => ({locale}))
}

`
  const setup = `  const {locale} = await params
  if (!hasLocale(routing.locales, locale)) notFound()
  ${live ? previewLayout(true) + 'const effective = inspection?.locale ?? locale\n  ' : ''}setRequestLocale(${language})
`
  return { imports, setup, language }
}

export function localeLayout(live = false) {
  const { imports, setup, language } = localeParts(live)
  return `${imports}export default async function RootLayout({children, params}: {
  children: React.ReactNode
  params: Promise<{locale: string}>
}) {
${setup}  return <html lang={${language}}><body><NextIntlClientProvider>{children}</NextIntlClientProvider>${live ? previewElement : ''}</body></html>
}
`
}

export function navigationSource(policy: PrefixSetup) {
  const navigation = `import { createNavigation } from 'next-intl/navigation'
import { routing } from './routing'

export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing)
`

  if (!policy.siteDomain) return navigation
  return (
    navigation +
    `
export function getAlternates(locale: string, href: string) {
  const base = ${JSON.stringify('https://' + policy.siteDomain + (policy.basePath ?? ''))}
  function address(language: string) {
    const path = getPathname({ locale: language, href })
    return ${policy.basePath ? "path === '/' ? base : " : ''}base + path
  }
  const languages = Object.fromEntries(routing.locales.map(code => [code, address(code)]))
  return {
    canonical: address(locale),
    languages: { ...languages, 'x-default': address(routing.defaultLocale) },
  }
}
`
  )
}

export const pageMatcher = `function matches(pattern: string, parts: string[]) {
  const tokens = pattern.split('/').filter(Boolean)
  for (const [i, token] of tokens.entries()) {
    if (token.startsWith('[[...')) return true
    if (!parts[i]) return false
    if (token.startsWith('[...')) return true
    if (!token.startsWith('[') && parts[i] !== token) return false
  }
  return parts.length === tokens.length
}

`

const barePageAction = `  // Server Actions post to the visible page URL, including bare default-language paths.
  if (!locale && request.method === 'POST' && (
    request.headers.has('next-action') ||
    request.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() === 'multipart/form-data'
  )) return localize(request)
`

export function proxySource(
  pages: string[],
  assets: string[],
  policy: Pick<PrefixSetup, 'prefix'>,
  version: 'current' | 'beta.0' = 'current',
) {
  const methodCheck = "!['GET','HEAD'].includes(request.method)"
  const methods =
    version === 'beta.0'
      ? ''
      : (policy.prefix === 'as-needed' ? barePageAction : '') +
        '  if (' +
        methodCheck +
        ') return NextResponse.next()\n'
  return `import createMiddleware from 'next-intl/middleware'
import { NextResponse, type NextRequest } from 'next/server'
import { routing } from './shared/i18n/routing'

const localize = createMiddleware(routing)
const pages: string[] = ${JSON.stringify(pages)}
const assets = new Set<string>(${JSON.stringify(assets)})

${pageMatcher}export default function proxy(request: NextRequest) {
  const {pathname} = request.nextUrl
  if (${version === 'beta.0' ? methodCheck + ' || ' : ''}assets.has(pathname) || /\\.[^/]+$/.test(pathname)) return NextResponse.next()
  const parts = pathname.split('/').filter(Boolean)
  if (['api', 'webhook', 'webhooks', '_next', 'assets', '.well-known'].includes(parts[0] ?? '')) return NextResponse.next()
  const locale = routing.locales.find(code => code === parts[0])
  const route = locale ? parts.slice(1) : parts
  if (!pages.some(pattern => matches(pattern, route))) return NextResponse.next()
${methods}${
    policy.prefix === 'as-needed'
      ? `  if (locale === routing.defaultLocale) {
    const target = new URL(request.url)
    target.pathname = request.nextUrl.basePath + (route.length ? '/' + route.join('/') : '')
    return NextResponse.redirect(target, 308)
  }
`
      : ''
  }  return localize(request)
}
`
}
