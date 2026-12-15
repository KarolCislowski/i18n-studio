import { afterEach, expect, it, vi } from 'vitest'
import { regionalPreview } from './regional'
const sample = {
  region: 'sv-SE',
  timeZone: 'Europe/Stockholm',
  currency: 'SEK',
  direction: 'ltr',
  hourCycle: 'h23',
}
afterEach(() => vi.unstubAllEnvs())
it('accepts independent settings and strips unrelated data during Studio development', () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  expect(regionalPreview(JSON.stringify({ ...sample, locale: 'en', currency: 'USD' }))).toEqual({
    ...sample,
    currency: 'USD',
  })
  for (const invalid of [
    { region: 'zz-XX' },
    { region: 'sv' },
    { timeZone: 'Mars/Base' },
    { direction: 'other' },
    { currency: 'ZZZ' },
    { hourCycle: '24' },
  ]) {
    expect(regionalPreview(JSON.stringify({ ...sample, ...invalid }))).toBeUndefined()
  }
  for (const invalid of ['{', 'null', undefined, [JSON.stringify(sample)], '{}'])
    expect(regionalPreview(invalid)).toBeUndefined()
})
it('ignores regional overrides in production and outside Studio', () => {
  vi.stubEnv('NODE_ENV', 'production')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  expect(regionalPreview(JSON.stringify(sample))).toBeUndefined()
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', undefined)
  expect(regionalPreview(JSON.stringify(sample))).toBeUndefined()
})
it('accepts time zone aliases used by other Intl runtimes', () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  const settings = { ...sample, timeZone: 'Asia/Kolkata' }
  expect(regionalPreview(JSON.stringify(settings))).toEqual(settings)
})
