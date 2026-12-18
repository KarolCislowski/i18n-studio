import { expect, it, vi } from 'vitest'
import { frameLanguage } from './frameLanguage'

it('separates normal requests from comparison frames and rejects repeated or malformed locale values', () => {
  expect(frameLanguage('/shop?q=pl')).toBe('single')
  expect(frameLanguage('/shop?__i18nLanguage=en-US')).toBe('frame:en-US')
  expect(frameLanguage('/?__i18nLanguage=pl&__i18nLanguage=en')).toBe('frame:')
  expect(frameLanguage('/?__i18nLanguage=pl%0A')).toBe('frame:')
  expect(frameLanguage('/?__i18nLanguage=')).toBe('frame:')
})

it('only annotates embedded documents and React Server Component requests on the configured Studio app port', async () => {
  const { channel } = await import('node:diagnostics_channel')
  const { enableFrameLanguages } = await import('./frameLanguage')
  const events = channel('http.server.request.start')
  const request = (port: number, destination: string, rsc = false) => {
    const headers: Record<string, string> = { 'sec-fetch-dest': destination }
    if (rsc) headers.rsc = '1'
    events.publish({
      request: { headers, url: '/cart?__i18nLanguage=pl', socket: { localPort: port } },
    })
    return headers['x-i18n-studio-frame']
  }
  vi.stubEnv('I18N_STUDIO_APP_PORT', '32189')
  try {
    enableFrameLanguages()
    expect(request(32189, 'iframe')).toBe('frame:pl')
    expect(request(32189, 'empty', true)).toBe('frame:pl')
    expect(request(32190, 'iframe')).toBeUndefined()
    expect(request(32189, 'document')).toBeUndefined()
    expect(request(32189, 'script')).toBeUndefined()
  } finally {
    vi.unstubAllEnvs()
  }
})
