import { expect, it, vi, afterEach } from 'vitest'
import { join } from 'node:path'
import { studioVite } from './vite'
afterEach(() => {
  vi.unstubAllEnvs()
})
it.each(['', 'https://outside.example', 'http://localhost:5000/path'])(
  'disables the plugin without a local Studio origin (%s)',
  (origin) => {
    vi.stubEnv('I18N_STUDIO_ORIGIN', origin)
    expect(studioVite()).toBe(false)
  },
)
it('instruments local JSX in the development server only', async () => {
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4403')
  const plugin = studioVite()
  if (!plugin) throw Error('Missing plugin')
  expect(plugin.apply).toBe('serve')
  expect(plugin.enforce).toBe('pre')
  const root = process.cwd()
  plugin.configResolved({ root })
  const source = '<h1>Home</h1>'
  for (const file of [
    'node_modules/lib/Button.tsx',
    '../other/App.jsx',
    'page.ts',
    'page.tsx?raw',
    'page.tsx?url',
  ]) {
    expect(await plugin.transform(source, join(root, file))).toBeUndefined()
  }
  expect((await plugin.transform(source, join(root, 'src/App.jsx')))?.code).toContain(
    'data-i18n-static',
  )
})
