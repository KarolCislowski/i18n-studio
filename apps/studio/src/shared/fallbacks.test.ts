import { expect, it } from 'vitest'
import { fallbackChain, fallbackMessages, messageOrigin } from './fallbacks'

const links = { 'de-AT': 'de', de: 'en' }
it('uses the first nonblank nested message without changing catalogs or parsing ICU', async () => {
  const source = {
    'de-AT': { ui: { name: 'Servus', blank: '  ' } },
    de: { ui: { name: 'Hallo', blank: 'Ja' } },
    en: {
      ui: { name: 'Hello', blank: 'Yes' },
      cart: { count: '{n, plural, one {# item} other {# items}}' },
    },
  }
  const original = JSON.stringify(source)
  const loaded: string[] = []
  const result = await fallbackMessages('de-AT', links, async (code) => {
    loaded.push(code)
    return source[code as keyof typeof source]
  })
  expect(result).toEqual({ ui: { name: 'Servus', blank: 'Ja' }, cart: source.en.cart })
  expect(loaded).toEqual(['de-AT', 'de', 'en'])
  expect(JSON.stringify(source)).toBe(original)
  expect(messageOrigin('de-AT', links, { 'de-AT': '  ', de: 'Ja', en: 'Yes' })).toBe('de')
  expect(messageOrigin('de-AT', links, { en: 'Hello' })).toBe('en')
  expect(messageOrigin('de-AT', links, {})).toBeUndefined()
  expect(messageOrigin('en', links, { en: 'Local' })).toBe('en')
})
it('refuses indirect cycles and never follows inherited entries', () => {
  expect(() => fallbackChain('de-AT', { ...links, en: 'de-AT' })).toThrow(/cycle/i)
  expect(fallbackChain('de', {})).toEqual(['de'])
  expect(fallbackChain('constructor', {})).toEqual(['constructor'])
})
