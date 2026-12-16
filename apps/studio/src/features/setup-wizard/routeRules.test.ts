import { starterRules } from './routePresets'
import { resolvePriority, type Source } from './routePreferences'
import { expect, it } from 'vitest'
import { matchRoute, ruleError, type RouteRule } from './routeRules'

const rules: RouteRule[] = [
  { path: '/app', scope: 'section', strategy: 'profile' },
  { path: '/app/admin', scope: 'exact', strategy: 'browser' },
  { path: '/app/admin', scope: 'section', strategy: 'fixed', locale: 'pl' },
  { path: '/', scope: 'exact', strategy: 'url' },
]

it('prefers an exact page, then the longest matching section regardless of order', () => {
  for (const list of [rules, [...rules].reverse()]) {
    expect(matchRoute(list, '/app/admin')).toBe(rules[1])
    expect(matchRoute(list, '/app/admin/42')).toBe(rules[2])
    expect(matchRoute(list, '/app')).toBe(rules[0])
    expect(matchRoute(list, '/')).toBe(rules[3])
    expect(matchRoute(list, '/application')).toBeUndefined()
    expect(matchRoute(list, '/App')).toBeUndefined()
  }
})
it('supports a root section and refuses invalid visit paths', () => {
  const root = { path: '/', scope: 'section', strategy: 'browser' } as const
  expect(matchRoute([root], '/żółć/123')).toBe(root)
  expect(matchRoute([root], '//example.com')).toBeUndefined()
})
it.each(['', 'login', '/a/', '/a//b', '/../admin', '/a?x=1', '/a#x', '/team/*', '/a%2fb'])(
  'rejects ambiguous rule path %s',
  (path) => {
    expect(ruleError([{ path, scope: 'exact', strategy: 'profile' }], ['en'])).toMatch(/path/i)
  },
)
it('rejects duplicate scopes and removed languages but permits a page inside its section', () => {
  expect(ruleError(rules, ['en', 'pl'])).toBe('')
  expect(ruleError([...rules, ...rules], ['pl'])).toMatch(/duplicate/i)
  expect(ruleError(rules, ['en'])).toMatch(/language/i)
})

it.each(['Website', 'Store', 'Business app', 'SaaS'] as const)(
  'adds editable %s rules only for new paths',
  (name) => {
    const existing: RouteRule = {
      path: '/login',
      scope: 'section',
      strategy: 'fixed',
      locale: 'sv',
    }
    const added = starterRules(name, [existing])
    expect(added.length).toBeGreaterThan(0)
    expect(added.some((rule) => rule.path === existing.path)).toBe(false)
    expect(ruleError([existing, ...added], ['en', 'sv'])).toBe('')
    expect(starterRules(name, [existing, ...added])).toEqual([])
  },
)

const policy = { strategy: 'browser', locales: ['en', 'sv', 'pl'], defaultLocale: 'en' } as const
const visit = {
  signedIn: true,
  profile: 'pl',
  tenant: 'SV',
  cookie: 'pl',
  browser: 'sv-SE',
  custom: { region: 'en' },
}
it('honors explicit order and isolates custom sources', () => {
  expect(resolvePriority(policy, ['tenant', 'profile'], visit)).toEqual({
    source: 'tenant',
    locale: 'sv',
  })
  expect(resolvePriority(policy, ['profile', 'tenant'], visit)).toEqual({
    source: 'profile',
    locale: 'pl',
  })
  expect(resolvePriority(policy, ['custom:billing', 'custom:region', 'tenant'], visit)).toEqual({
    source: 'custom:region',
    locale: 'en',
  })
  expect(resolvePriority(policy, ['browser', 'cookie'], visit)).toEqual({
    source: 'browser',
    locale: 'sv',
  })
})
it('skips missing or unsupported values and ignores a signed-out profile', () => {
  const guest = { ...visit, tenant: 'fr', signedIn: false }
  expect(resolvePriority(policy, ['profile', 'tenant', 'custom:unknown'], guest)).toEqual({
    source: 'default',
    locale: 'en',
  })
  expect(resolvePriority(policy, ['profile', 'tenant', 'cookie'], guest)).toEqual({
    source: 'cookie',
    locale: 'pl',
  })
})
it.each([
  [],
  ['cookie', 'cookie'],
  ['custom:'],
  ['custom:bad key'],
  ['custom:team', 'custom:team'],
] satisfies Source[][])('rejects invalid source lists %#', (...sources) => {
  expect(
    ruleError([{ path: '/', scope: 'section', strategy: 'priority', sources }], ['en']),
  ).toMatch(/source/i)
})
