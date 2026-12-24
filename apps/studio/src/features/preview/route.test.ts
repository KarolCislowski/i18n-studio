import { expect, it } from 'vitest'
import { previewRoute, addressRoute } from './route'

const origin = 'https://shop.test'
it('preserves application parameters and fragments and strips all preview overrides', () => {
  expect(
    previewRoute(
      '/shop?__i18nMarket=se&__i18nLanguage=pl&__i18nSample=test&q=coffee&__i18nRegion=test&__i18nStudio=rtl&q=tea#list',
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

it('accepts typed paths and pasted application URLs with ordinary query parameters', () => {
  expect(addressRoute(' /coffee beans?q=a%20b#more ', origin)).toBe('/coffee%20beans?q=a%20b#more')
  expect(
    addressRoute('https://shop.test:443/shop/../cart?__i18nStudio=rtl&color=red', origin),
  ).toBe('/cart?color=red')
  expect(addressRoute('https://shop.test', origin)).toBe('/')
})

it('rejects ambiguous paths, credentials and URLs outside the configured application', () => {
  for (const address of [
    '',
    '  ',
    'shop',
    '//shop.test/cart',
    '/\\shop.test/cart',
    'https://shop.test:9000',
    'http://shop.test',
    'https://user@shop.test',
    'https://shop.test.example',
    'javascript:alert(1)',
    'blob:https://shop.test/id',
    'https://shop.test//shop',
    '/shop\n/cart',
  ]) {
    expect(addressRoute(address, origin)).toBeNull()
  }
})
