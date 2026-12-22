import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { expect, it } from 'vitest'
import { mediaFiles, parseMediaManifest } from './index'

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
    if (name !== 'manifest.json') expect(read(directory, name)).toBe(source)
  }
  expect(() => parseMediaManifest(read(directory, 'manifest.json'))).not.toThrow()
})
