import { afterEach, expect, it, vi } from 'vitest'
import { previewCatalog } from './pseudo'
afterEach(() => vi.unstubAllEnvs())
it.each(['production', 'test', 'development'])(
  'ignores a preview parameter outside Studio in %s',
  (mode) => {
    vi.stubEnv('NODE_ENV', mode)
    vi.stubEnv('I18N_STUDIO_ORIGIN', mode === 'development' ? undefined : 'http://localhost:4400')
    const catalog = { title: 'Hello' }
    expect(previewCatalog(catalog, [catalog], 'keys')).toBe(catalog)
  },
)
it('enables a scoped preview during Studio development', () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  const catalog = { title: 'Hello' }
  expect(previewCatalog(catalog, [catalog], 'keys')).toEqual({ title: 'title' })
})
