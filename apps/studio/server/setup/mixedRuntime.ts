import { usesProfile } from '../../src/features/setup-wizard/routeRules'
import type { MixedPolicy } from './mixedPolicy'

export function contextSource(policy: MixedPolicy) {
  const profile = policy.strategy === 'profile' || usesProfile(policy.routeRules)
  return `import 'server-only'
${profile ? "import { getProfileLocale } from './getProfileLocale'\n" : ''}${policy.profileWriter ? "import { saveProfileLocale } from './saveProfileLocale'\n" : ''}
type Context = {
  signedIn: boolean
  profile?: string
  tenantKey?: string
  tenant?: string
  custom?: Record<string, string>
}

// Use the current authenticated session. Set signedIn even for a user with no preference.
// Supply a stable, opaque tenantKey for organization rules and scope profile access accordingly.
export async function readRouteContext(): Promise<Context> {
  ${profile ? "const profile = await getProfileLocale()\n  return { signedIn: profile !== null, profile: profile ?? '' }" : 'return { signedIn: false }'}
}

// Authorize the current user and organization again before saving.
export const writeProfile: ((locale: string) => Promise<boolean>) | undefined = ${policy.profileWriter ? '(locale) => saveProfileLocale(locale)' : 'undefined'}
`
}

export const visitSource = `import 'server-only'
import { cache } from 'react'
import { headers, cookies } from 'next/headers'
import { policy } from './routePolicy'
import { matchRoute } from './routeRules'
import { resolveLanguage } from './resolveLanguage'
import { resolvePriority, type Visit } from './routePreferences'
import { readRouteContext } from './routeContext'

type Route = { logical: string; path: string; prefix?: string; query: string }

export async function readVisit() {
  const request = await headers()
  const raw = request.get('x-i18n-route')
  const route: Route | undefined = raw ? JSON.parse(decodeURIComponent(raw)) : undefined
  const rule = route && matchRoute(policy.routeRules,route.logical)
  const strategy = rule?.strategy ?? policy.strategy
  const scoped = rule?.strategy === 'priority' && rule.sources.includes('tenant')
  const context: Visit & { tenantKey?: string } = strategy === 'priority' || strategy === 'profile'
    ? await readRouteContext() : { signedIn: false }
  const key = context.tenantKey
  const cookie = !scoped ? 'NEXT_LOCALE' : key && /^[A-Za-z0-9_-]{1,64}$/.test(key) ? 'NEXT_LOCALE_' + key : null
  const visitor: Visit = {
    ...(cookie ? context : { signedIn: false }),
    prefix: route?.prefix ?? '',
    browser: request.get('accept-language') ?? '',
    cookie: cookie ? (await cookies()).get(cookie)?.value ?? '' : ''
  }
  const locale = rule?.strategy === 'fixed' ? rule.locale
    : rule?.strategy === 'priority' ? resolvePriority(policy,rule.sources,visitor).locale
    : resolveLanguage({...policy,strategy:rule?.strategy ?? policy.strategy},visitor).locale
  return { locale, visitor, cookie, route, rule }
}

export const currentVisit = cache(readVisit)
`

export const switchSource = `import { cookies } from 'next/headers'
import { refresh } from 'next/cache'
import { policy } from './routePolicy'
import { currentVisit, readVisit } from './routeVisit'
import { switchDecision } from './languageSwitch'
import { writeProfile } from './routeContext'
import { publicPath } from './urlPath'

export async function LanguageSwitcher() {
  const { locale, visitor, rule, route, cookie } = await currentVisit()
  if (!rule?.switcher || !route) return null
  if (rule.switcher === 'url') {
    const query = route.query ? '?' + route.query : ''
    return <nav aria-label="Language">{policy.locales.map(code =>
      <a key={code} hrefLang={code} aria-current={code === locale ? 'page' : undefined}
        href={publicPath(route.path,code,policy) + query}>{code}</a>
    )}</nav>
  }
  const path = route.logical
  const preview = switchDecision(policy,rule,visitor,locale)
  const readOnly = preview.target === 'profile' && !writeProfile
  const disabled = readOnly || !cookie || 'blocked' in preview
  const expected = preview.target

  async function change(data: FormData) {
    'use server'
    const selected = data.get('locale')
    const current = await readVisit()
    if (!current.rule || current.route?.logical !== path || !current.cookie ||
        current.cookie !== cookie || typeof selected !== 'string') return
    const result = switchDecision(policy,current.rule,current.visitor,selected)
    if ('blocked' in result || result.target !== expected) return
    if (result.target === 'device') {
      const jar = await cookies()
      jar.set(current.cookie,selected,{path:policy.basePath || '/',httpOnly:true,sameSite:'lax',maxAge:31536000})
    } else if (result.target === 'profile') {
      if (!writeProfile || !await writeProfile(selected)) return
    }
    refresh()
  }

  return <form action={change}>
    <label>Language <select key={locale} name="locale" defaultValue={locale} disabled={disabled}>
      {policy.locales.map(code => <option key={code} value={code}>{code}</option>)}
    </select></label>
    <button disabled={disabled}>Change language</button>
    {disabled && <span>{!cookie ? 'Organization unavailable.' :
      readOnly ? 'Profile updates are unavailable.' :
      preview.blocked === 'signedOut' ? 'Sign in to change language.' : 'A higher-priority preference controls this language.'}</span>}
  </form>
}
`
