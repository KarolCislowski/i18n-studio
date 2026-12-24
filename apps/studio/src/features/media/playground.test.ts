import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import {
  mediaFiles,
  parseMediaManifest,
  parseMarkets,
  resolveMediaDetails,
  resolveMedia,
} from './index'

const root = resolve(import.meta.dirname, '../../../../..')
const app = resolve(root, 'apps/playground-next')
const read = (directory: string, file: string) => readFileSync(resolve(directory, file), 'utf8')

it('runs media init in the configured playground from either package', () => {
  const workspace = JSON.parse(read(root, 'package.json'))
  const playground = JSON.parse(read(app, 'package.json'))
  expect(workspace.scripts['media:init']).toBe(
    'pnpm build:studio && pnpm --filter ' + playground.name + ' media:init',
  )
  expect(playground.scripts['media:init']).toBe('dev-i18n-studio media init')
})
it('ships a readable playground manifest and migration-compatible generated helpers', () => {
  const directory = resolve(app, 'src/shared/i18n/media')
  const fallbacks = JSON.parse(read(directory, 'fallbacks.json'))
  for (const [name, source] of Object.entries(mediaFiles(fallbacks))) {
    if (name === 'markets.json') {
      expect(source).toBe('[]\n')
      expect(parseMarkets(JSON.parse(read(directory, name)))).toEqual([
        { id: 'se', name: 'Sweden' },
        { id: 'pl', name: 'Poland' },
      ])
    } else if (name !== 'manifest.json') expect(read(directory, name)).toBe(source)
  }
  expect(() => parseMediaManifest(read(directory, 'manifest.json'))).not.toThrow()
})

it('ships a playable shop lesson and matching caption files for each store and language', () => {
  const manifest = parseMediaManifest(read(app, 'src/shared/i18n/media/manifest.json'))
  const key = 'shop.brew.lesson'
  expect(resolveMedia(manifest, key, 'sv')).toEqual({ status: 'missing' })
  for (const market of ['se', 'pl']) {
    for (const locale of ['sv', 'pl']) {
      const source = '/media/' + market + '/espresso.webm'
      expect(resolveMedia(manifest, key, locale, {}, market)).toMatchObject({ market, src: source })
      expect(readFileSync(resolve(app, 'public' + source)).readUInt32BE()).toBe(0x1a45dfa3)
      const track = '/media/' + market + '/' + locale + '.vtt'
      expect(resolveMediaDetails(manifest, key, locale, {}, market).captions).toEqual({
        src: track,
        srcLang: locale,
      })
      expect(read(app, 'public' + track)).toMatch(/^WEBVTT/)
    }
  }
})
