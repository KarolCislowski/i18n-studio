import { it, expect } from 'vitest'
import { variantSuggestions, suggestKeys } from './keys'
it('disambiguates repeated filenames and keeps registered and reserved keys out of a bulk import', () => {
  const sources = [
    '/en/logo.png',
    '/images/logo.jpg',
    '/constructor.svg',
    'https://cdn.example.org/welcome%20clip.mp4?version=1',
  ]
  expect([...suggestKeys(sources, ['media.logo']).values()]).toEqual([
    'media.logo-2',
    'media.logo-3',
    'media.constructor-2',
    'media.welcome-clip',
  ])
})

it('groups configured locale folders and suffixes without guessing ambiguous sets', () => {
  const sources = [
    '/images/banner-en.webp',
    '/images/banner-pl.webp',
    '/sv/movie.mp4',
    '/en/movie.mp4',
    '/a-en.png',
    '/a_pl.png',
    '/a-pl.png',
    '/other-fr.webp',
    '/en/item-pl.png',
  ]
  const result = variantSuggestions(sources, ['en', 'pl', 'sv'], [])
  expect(result.get(sources[0]!)).toEqual({ key: 'images.banner', locale: 'en' })
  expect(result.get(sources[1]!)).toEqual({ key: 'images.banner', locale: 'pl' })
  expect(result.get('/sv/movie.mp4')?.key).toBe(result.get('/en/movie.mp4')?.key)
  expect(result.size).toBe(4)
})
