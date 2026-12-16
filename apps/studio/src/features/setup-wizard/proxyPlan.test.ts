import { it, expect } from 'vitest'
import { proxyPlan, previewRequest } from './proxyPlan'
import { routePlan } from './routePlan'
const inventory = {
  app: 'src/app',
  files: ['src/app/page.tsx', 'src/app/shop/[[...parts]]/page.tsx', 'src/app/hooks/[id]/route.ts'],
  warnings: [],
  routingFiles: ['src/proxy.ts'],
}
const policy = {
  prefix: 'always',
  locales: ['en', 'pl'],
  defaultLocale: 'en',
  basePath: '/app',
  slugs: { pl: { shop: 'sklep' } },
} as const
const routes = routePlan(inventory, policy)
function check(path: string, method = 'GET', handled = false) {
  return previewRequest(proxyPlan(inventory), routes, policy, {
    path,
    locale: 'pl',
    method,
    handled,
  })
}
it('respects existing responses and bypasses excluded or unrelated requests', () => {
  expect(check('/app/shop', 'GET', true)).toEqual({ action: 'preserve' })
  for (const path of [
    '/app/api/orders',
    '/app/webhooks/a',
    '/app/shop/a.png',
    '/app/_next/static/x',
    '/app/assets/icon',
    '/app/hooks/123',
    '/app2/shop',
    '/app/unknown',
    '/app/shop/%2e%2e',
    '//other.example/shop',
    '/app/shop/%2Fprivate',
  ])
    expect(check(path)).toEqual({ action: 'skip' })
  expect(check('/app/shop', 'POST')).toEqual({ action: 'skip' })
})
it('previews negotiated direct redirects and recognizes canonical addresses on the next visit', () => {
  expect(check('/app/shop/items/42?q=a%20b', 'HEAD')).toEqual({
    action: 'redirect',
    status: 307,
    to: '/app/pl/sklep/items/42?q=a%20b',
  })
  expect(check('/app/shop')).toMatchObject({ action: 'redirect', to: '/app/pl/sklep' })
  expect(check('/app/pl/sklep/items/42')).toEqual({ action: 'serve', locale: 'pl' })
  expect(check('/app')).toMatchObject({ action: 'redirect', to: '/app/pl' })
})
it('requires manual composition for competing routing files', () => {
  const plan = proxyPlan({ ...inventory, routingFiles: ['middleware.ts', 'src/proxy.ts'] })
  expect(
    previewRequest(plan, routes, policy, {
      path: '/app/shop',
      method: 'GET',
      locale: 'en',
      handled: false,
    }),
  ).toEqual({ action: 'review' })
})

it('leaves extensionless public assets under the base path to the host', () => {
  const plan = proxyPlan({ ...inventory, publicAssets: ['/shop/special'] })
  expect(
    previewRequest(plan, routes, policy, {
      path: '/app/shop/special?view=1',
      method: 'GET',
      locale: 'pl',
      handled: false,
    }),
  ).toEqual({ action: 'skip' })
})
it('uses the preview host and preserves Unicode and query strings in direct domain redirects', () => {
  const domain = {
    ...policy,
    prefix: 'domain',
    domains: { en: 'store.example', pl: 'shop.pl' },
  } as const
  const pageRoutes = routePlan(inventory, domain)
  const request = { path: '/app/shop/%C5%BC?view=1', locale: 'pl', method: 'GET', handled: false }
  expect(previewRequest(proxyPlan(inventory), pageRoutes, domain, request)).toEqual({
    action: 'redirect',
    status: 308,
    to: 'https://shop.pl/app/sklep/%C5%BC?view=1',
  })
  expect(
    previewRequest(proxyPlan(inventory), pageRoutes, domain, { ...request, locale: 'en' }),
  ).toEqual({ action: 'serve', locale: 'en' })
})
