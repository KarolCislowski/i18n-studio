export type Strategy = 'browser' | 'profile' | 'url'

export type PrefixPolicy = 'always' | 'as-needed' | 'domain'

export type LanguagePolicy = {
  locales: readonly string[]
  defaultLocale: string
  strategy: Strategy
  prefix?: PrefixPolicy
  domains?: Record<string, string>
}

type Visitor = {
  signedIn?: boolean
  profile?: string
  prefix?: string
  domain?: string
  cookie?: string
  browser?: string
}

function canonical(value: string) {
  try {
    return new Intl.Locale(value.trim()).toString()
  } catch {
    return undefined
  }
}

function browserMatch(header: string, supported: readonly string[]) {
  const ranges = header.split(',').flatMap((entry) => {
    const match = /^([^;]+?)(?:\s*;\s*q=(0(?:\.\d{0,3})?|1(?:\.0{0,3})?))?$/i.exec(entry.trim())
    const tag = match?.[1] && canonical(match[1])
    return tag ? [{ tag, weight: Number(match?.[2] ?? 1) }] : []
  })
  const excluded = new Set(ranges.filter((item) => !item.weight).map((item) => item.tag))
  for (const { tag, weight } of ranges.sort((a, b) => b.weight - a.weight)) {
    if (!weight) continue
    const locale = new Intl.Locale(tag)
    for (const candidate of [tag, locale.baseName, locale.language]) {
      if (supported.includes(candidate) && !excluded.has(candidate)) return candidate
    }
  }
}

export function resolveLanguage(policy: LanguagePolicy, visitor: Visitor) {
  const supported = (tag?: string) => {
    const value = tag && canonical(tag)
    return value && policy.locales.includes(value) ? value : undefined
  }
  if (policy.strategy === 'url' && policy.prefix === 'domain') {
    const locale = policy.locales.find(
      (code) => visitor.domain && policy.domains?.[code] === visitor.domain.toLowerCase(),
    )
    if (locale) return { locale, source: 'domain' } as const
  } else if (policy.strategy === 'url') {
    const locale = supported(visitor.prefix)
    if (locale) return { locale, source: 'prefix' } as const
    if (policy.prefix === 'as-needed' && !visitor.prefix)
      return { locale: policy.defaultLocale, source: 'unprefixed' } as const
  }
  if (policy.strategy === 'profile' && visitor.signedIn) {
    const locale = supported(visitor.profile)
    if (locale) return { locale, source: 'profile' } as const
  }
  const cookie = supported(visitor.cookie)
  if (cookie) return { locale: cookie, source: 'cookie' } as const
  const browser = browserMatch(visitor.browser ?? '', policy.locales)
  if (browser) return { locale: browser, source: 'browser' } as const
  return { locale: policy.defaultLocale, source: 'default' } as const
}
