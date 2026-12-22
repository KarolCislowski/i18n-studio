import { it, expect, vi } from 'vitest'
import { withHandbook } from './handbook'
const html = '<head></head>'
it('omits documentation links without a trusted HTTP loopback or HTTPS origin', () => {
  for (const value of [
    '',
    'javascript:alert(1)',
    'http://docs.example',
    'https://user:pass@example.org',
    'https://example.org/private',
    'https://docs.example?token=secret',
    'https://docs.example/#token',
    'https://x"><script>',
    'bad',
  ]) {
    expect(withHandbook(html, value)).toBe(html)
  }
})
it('passes only the normalized handbook origin to both Studio entry points', () => {
  for (const origin of ['http://localhost:4402', 'http://127.0.0.1:4412', 'https://docs.example']) {
    expect(withHandbook(html, origin + '/')).toBe(
      '<head><meta name="studio-handbook" content="' + origin + '"></head>',
    )
  }
})

it('offers the hosted handbook by default and respects explicit opt-out', () => {
  vi.stubEnv('I18N_STUDIO_DOCS_ORIGIN', undefined)
  const result = withHandbook(html)
  vi.unstubAllEnvs()
  expect(result).toContain('content="https://dev-i18n-studio.cislowski-karol.com"')
  expect(withHandbook(html, 'off')).toBe(html)
})
