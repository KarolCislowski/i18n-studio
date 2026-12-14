import { expect, it } from 'vitest'
import { resolvePreview, isPreviewRequest } from './preview'

it('uses a supported override only during Studio development', () => {
  expect(resolvePreview('pl', true)).toBe('pl')
  expect(resolvePreview('sv', true)).toBe('sv')
  expect(resolvePreview('pl', false)).toBe('profile')
})
it.each([undefined, '', 'en', '__proto__'])('falls back to the profile for %s', (value) => {
  expect(resolvePreview(value, true)).toBe('profile')
})
it('only accepts explicit preview commands for supported modes', () => {
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'pl' })).toBe(true)
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'profile' })).toBe(true)
  expect(isPreviewRequest({ type: 'i18n:preview', mode: 'en' })).toBe(false)
  expect(isPreviewRequest({ type: 'other', mode: 'sv' })).toBe(false)
  expect(isPreviewRequest(null)).toBe(false)
})
