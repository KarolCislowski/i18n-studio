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
