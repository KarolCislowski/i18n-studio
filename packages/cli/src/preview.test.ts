import { expect, it } from 'vitest'
import { resolvePreview, isPreviewRequest } from './preview'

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
