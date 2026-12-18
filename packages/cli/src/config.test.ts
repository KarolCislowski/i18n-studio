import { afterEach, expect, it, vi } from 'vitest'
import { studioRules } from './config'
afterEach(() => {
  vi.unstubAllEnvs()
})

it.each(['production', 'test', 'development'])('leaves normal %s builds unchanged', (mode) => {
  vi.stubEnv('NODE_ENV', mode)
  vi.stubEnv('I18N_STUDIO_ORIGIN', mode === 'development' ? undefined : 'http://localhost:4400')
  expect(studioRules()).toEqual({})
})

it('only adds a local JSX rule for a Studio development server', () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  expect(studioRules()).toMatchObject({
    '*.{tsx,jsx}': {
      loaders: [
        {
          loader: 'dev-i18n-studio/loader',
          options: { root: process.cwd(), markerVersion: 6, workspaces: [] },
        },
      ],
    },
  })
})
