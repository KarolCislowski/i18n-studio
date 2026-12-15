import { expect, it } from 'vitest'
import { resolvePreview, isPreviewRequest, isSampleRequest } from './preview'

it('uses a supported override only during Studio development', () => {
  expect(resolvePreview('pl', true, ['pl', 'sv'])).toBe('pl')
  expect(resolvePreview('sv', true, ['pl', 'sv'])).toBe('sv')
  expect(resolvePreview('pl', false, ['pl', 'sv'])).toBe('profile')
})
it.each([undefined, '', 'en', '__proto__'])('falls back to the profile for %s', (value) => {
  expect(resolvePreview(value, true, ['pl', 'sv'])).toBe('profile')
})
it('only accepts explicit preview commands for supported modes', () => {
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'pl' }, ['pl', 'sv'])).toBe(true)
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'profile' }, ['pl', 'sv'])).toBe(true)
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'en' }, ['pl', 'sv'])).toBe(false)
  expect(isPreviewRequest({ type: 'other', mode: 'sv' }, ['pl', 'sv'])).toBe(false)
  expect(isPreviewRequest(null, ['pl', 'sv'])).toBe(false)
})
it('limits language overrides to consumer catalogs', () => {
  expect(resolvePreview('en-GB', true, ['en-GB'])).toBe('en-GB')
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'pl' }, ['en-GB'])).toBe(false)
})

it('accepts only scoped text previews and explicit resets for the current locale', () => {
  const sample = { type: 'i18n:sample', key: 'cart.price', locale: 'sv', text: '15 SEK' }
  expect(isSampleRequest(sample, 'sv')).toBe(true)
  expect(isSampleRequest({ ...sample, text: null }, 'sv')).toBe(true)
  expect(isSampleRequest(sample, 'pl')).toBe(false)
  for (const invalid of [
    null,
    {},
    { ...sample, text: 42 },
    { ...sample, text: undefined },
    { ...sample, key: '' },
    { ...sample, type: 'i18n:select' },
  ]) {
    expect(isSampleRequest(invalid, 'sv')).toBe(false)
  }
})

it('resolves comparison languages without falling through to a shared override', () => {
  const locales = ['sv', 'pl']
  expect(resolvePreview('sv', true, locales, 'pl')).toBe('pl')
  expect(resolvePreview('sv', true, locales, ['pl', 'sv'])).toBe('profile')
  expect(resolvePreview('sv', true, locales, 'it')).toBe('profile')
  expect(resolvePreview('sv', false, locales, 'pl')).toBe('profile')
})
