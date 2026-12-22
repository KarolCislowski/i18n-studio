import { it, expect } from 'vitest'
import { suggestKeys } from './keys'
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
