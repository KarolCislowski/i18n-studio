import { expect, it } from 'vitest'
import { previewRoute } from './route'

const origin = 'https://shop.test'
it('preserves application parameters and fragments and strips all preview overrides', () => {
  expect(
    previewRoute(
      '/shop?__i18nLanguage=pl&q=coffee&__i18nRegion=test&__i18nStudio=rtl&q=tea#list',
      origin,
    ),
  ).toBe('/shop?q=coffee&q=tea#list')
  expect(previewRoute('/shop?value=a%20b#more', origin)).toBe('/shop?value=a%20b#more')
})
it('only accepts local application paths from the bridge', () => {
  for (const route of [
    null,
    {},
    'https://other.test',
    '//other.test',
    '/\\other.test',
    '/..//other.test',
    'javascript:alert(1)',
    'shop',
  ]) {
    expect(previewRoute(route, origin)).toBeNull()
  }
})
