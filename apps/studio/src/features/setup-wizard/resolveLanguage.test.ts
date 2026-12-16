import { expect, it } from 'vitest'
import { resolveLanguage } from './resolveLanguage'

const plan = {
  locales: ['en', 'pl', 'sv', 'en-GB'],
  defaultLocale: 'pl',
  strategy: 'profile',
} as const
const visitor = { profile: 'sv', cookie: 'en', browser: 'pl-PL', prefix: 'en-GB' }

it('ignores the profile after logout and restores the remembered language', () => {
  expect(resolveLanguage(plan, { ...visitor, signedIn: true })).toEqual({
    locale: 'sv',
    source: 'profile',
  })
  expect(resolveLanguage(plan, { ...visitor, signedIn: false })).toEqual({
    locale: 'en',
    source: 'cookie',
  })
})
it('uses only the selected strategy before the common fallback chain', () => {
  expect(
    resolveLanguage({ ...plan, strategy: 'browser' }, { ...visitor, signedIn: true }).source,
  ).toBe('cookie')
  expect(resolveLanguage({ ...plan, strategy: 'url' }, visitor)).toEqual({
    locale: 'en-GB',
    source: 'prefix',
  })
  expect(resolveLanguage({ ...plan, strategy: 'url' }, { ...visitor, prefix: 'fr' }).source).toBe(
    'cookie',
  )
})
it('skips missing or unsupported values and canonicalizes supported tags', () => {
  expect(resolveLanguage(plan, { signedIn: true, profile: 'fr', cookie: 'SV' })).toEqual({
    locale: 'sv',
    source: 'cookie',
  })
  expect(resolveLanguage(plan, { cookie: 'fr', browser: 'bad_tag, de' })).toEqual({
    locale: 'pl',
    source: 'default',
  })
  expect(resolveLanguage(plan, {}).source).toBe('default')
})
it.each([
  ['sv;q=0.1, en-gb;q=0.8', 'en-GB'],
  ['sv-SE, en', 'sv'],
  ['en-US, sv', 'en'],
  ['fr, sv;q=0, en;q=bad', 'pl'],
  ['en;q=0.5, sv;q=0.5', 'en'],
  ['*', 'pl'],
  ['sv-SE, sv;q=0, en', 'en'],
])('resolves browser preferences %s to %s', (browser, locale) => {
  expect(resolveLanguage(plan, { browser }).locale).toBe(locale)
})
it('does not read lower priority preferences once the profile matches', () => {
  expect(
    resolveLanguage(plan, {
      signedIn: true,
      profile: 'sv',
      get browser(): string {
        throw Error('unused')
      },
    }).source,
  ).toBe('profile')
})

it('treats a bare URL as the default language only when the default prefix is omitted', () => {
  const url = { ...plan, strategy: 'url', prefix: 'as-needed' } as const
  const preferences = { cookie: 'sv', browser: 'en' }
  expect(resolveLanguage(url, preferences)).toEqual({ locale: 'pl', source: 'unprefixed' })
  expect(resolveLanguage(url, { ...preferences, prefix: 'en' })).toEqual({
    locale: 'en',
    source: 'prefix',
  })
  expect(resolveLanguage(url, { ...preferences, prefix: 'pl' }).locale).toBe('pl')
  expect(resolveLanguage({ ...url, prefix: 'always' }, preferences).locale).toBe('sv')
})

it('resolves the selected domain independently of the cookie and browser', () => {
  const policy = {
    ...plan,
    strategy: 'url',
    prefix: 'domain',
    domains: { pl: 'store.pl', en: 'shop.example' },
  } as const
  expect(resolveLanguage(policy, { domain: 'STORE.PL', cookie: 'en' })).toEqual({
    locale: 'pl',
    source: 'domain',
  })
})
