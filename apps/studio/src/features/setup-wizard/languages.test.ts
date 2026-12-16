import { it, expect } from 'vitest'
import { parseLanguages } from './languages'

it('accepts regional language tags, canonicalizes them and preserves source order', () => {
  expect(parseLanguages(' en-us ', 'pt-br, PL,pl,en-US')).toEqual({
    locales: ['en-US', 'pt-BR', 'pl'],
    invalid: [],
  })
})
it('reports invalid tags and does not silently substitute a missing source language', () => {
  expect(parseLanguages('en', 'pl,foo_bar, ,../de')).toEqual({
    locales: ['en', 'pl'],
    invalid: ['foo_bar', '../de'],
  })
  expect(parseLanguages('', 'pl').invalid).toEqual(['Source language'])
})
