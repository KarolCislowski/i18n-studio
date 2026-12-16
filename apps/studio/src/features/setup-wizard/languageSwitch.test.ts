import { expect, it } from 'vitest'
import { ruleError, type RouteRule } from './routeRules'
import { switchDecision, switchOptions } from './languageSwitch'

const policy = { strategy: 'browser', locales: ['en', 'pl', 'sv'], defaultLocale: 'en' } as const
const base = { path: '/app', scope: 'section' } as const
const rule: RouteRule = {
  ...base,
  strategy: 'priority',
  sources: ['tenant', 'profile', 'cookie', 'browser'],
  switcher: 'adaptive',
}
const visit = { signedIn: true, profile: 'en', cookie: 'pl' }

it('offers only destinations that the matched route can read', () => {
  expect(switchOptions({ ...base, strategy: 'fixed', locale: 'en' })).toEqual([])
  expect(switchOptions({ ...base, strategy: 'url' })).toEqual(['url'])
  expect(switchOptions({ ...base, strategy: 'browser' })).toEqual(['device'])
  expect(switchOptions({ ...base, strategy: 'profile' })).toEqual(['adaptive', 'profile', 'device'])
  expect(switchOptions({ ...rule, sources: ['tenant', 'browser'] })).toEqual([])
  expect(switchOptions({ ...rule, sources: ['profile'] })).toEqual(['profile'])
})
it('blocks review when a priority edit removes the selected destination', () => {
  expect(ruleError([{ ...rule, sources: ['cookie'] }], policy.locales)).toMatch(/switcher/i)
})
it('targets only the guest device or the authenticated profile', () => {
  expect(switchDecision(policy, rule, { ...visit, signedIn: false }, 'sv')).toEqual({
    target: 'device',
    patch: { cookie: 'sv' },
  })
  expect(switchDecision(policy, rule, visit, 'sv')).toEqual({
    target: 'profile',
    patch: { profile: 'sv' },
  })
  expect(visit).toEqual({ signedIn: true, profile: 'en', cookie: 'pl' })
})
it('rejects signed-out profile writes, disabled switches and unsupported choices', () => {
  expect(switchDecision(policy, { ...rule, switcher: 'profile' }, {}, 'sv')).toMatchObject({
    blocked: 'signedOut',
  })
  expect(switchDecision(policy, { ...base, strategy: 'browser' }, visit, 'sv')).toMatchObject({
    blocked: 'unavailable',
  })
  expect(switchDecision(policy, rule, visit, 'fr')).toMatchObject({ blocked: 'unsupported' })
})
it('reports the winning preference instead of writing a shadowed value', () => {
  expect(switchDecision(policy, rule, { ...visit, tenant: 'pl' }, 'sv')).toEqual({
    blocked: 'conflict',
    source: 'tenant',
  })
  expect(switchDecision(policy, { ...rule, switcher: 'device' }, visit, 'sv')).toEqual({
    blocked: 'conflict',
    source: 'profile',
  })
  expect(
    switchDecision(
      policy,
      { ...rule, sources: ['custom:region', 'profile', 'cookie'] },
      { ...visit, custom: { region: 'pl' } },
      'sv',
    ),
  ).toEqual({ blocked: 'conflict', source: 'custom:region' })
  expect(switchDecision(policy, { ...rule, sources: ['cookie', 'profile'] }, visit, 'sv')).toEqual({
    blocked: 'conflict',
    source: 'cookie',
  })
})
it('changes only the address for prefix and domain strategies', () => {
  const url = { ...base, strategy: 'url', switcher: 'url' } as const
  expect(switchDecision(policy, url, visit, 'pl')).toEqual({
    target: 'url',
    patch: { prefix: 'pl' },
  })
  expect(switchDecision({ ...policy, prefix: 'as-needed' }, url, visit, 'en')).toEqual({
    target: 'url',
    patch: { prefix: '' },
  })
  expect(
    switchDecision({ ...policy, prefix: 'domain', domains: { pl: 'shop.pl' } }, url, visit, 'pl'),
  ).toEqual({ target: 'url', patch: { domain: 'shop.pl' } })
})
