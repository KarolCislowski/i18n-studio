import { expect, it } from 'vitest'
import { routePlan } from './routePlan'

function plan(...paths: string[]) {
  return routePlan(
    { app: 'app', files: paths.map((path) => 'app/' + path), warnings: [] },
    { locales: ['en', 'pl'], defaultLocale: 'en' },
  )
}
it('prefixes visible segments and preserves groups and catch-all parameters in file paths', () => {
  const routes = plan(
    'page.tsx',
    '(store)/projects/[id]/page.tsx',
    'shop/[[...slug]]/page.jsx',
    'docs/[...parts]/page.js',
    'api/cart/route.ts',
  )
  expect(routes).toMatchObject([
    { current: '/', target: '/[locale]', action: 'prefix' },
    {
      current: '/projects/[id]',
      target: '/[locale]/projects/[id]',
      destination: 'app/[locale]/(store)/projects/[id]/page.tsx',
    },
    { current: '/shop/[[...slug]]', target: '/[locale]/shop/[[...slug]]' },
    { current: '/docs/[...parts]', target: '/[locale]/docs/[...parts]' },
    { current: '/api/cart', action: 'keep', target: '/api/cart' },
  ])
})
it('avoids proposing moves for collisions, existing prefixes and complex routing', () => {
  const routes = plan(
    '(site)/pl/help/page.tsx',
    '[lang]/page.tsx',
    '[...slug]/page.tsx',
    'blog/[locale]/page.tsx',
    '@modal/(.)login/page.tsx',
    '(a)/shop/page.tsx',
    '(b)/shop/page.tsx',
    'api/status/page.tsx',
  )
  expect(routes).toHaveLength(8)
  for (const row of routes)
    expect(row).toMatchObject({ action: 'review', target: null, reason: expect.any(String) })
})

it('withholds destinations already handled under a locale or dynamic prefix', () => {
  const routes = plan(
    'blog/[id]/page.tsx',
    '(legacy)/en/blog/[slug]/page.tsx',
    'store/page.tsx',
    '[locale]/store/page.tsx',
    'page.tsx',
    'pl/route.ts',
    'docs/[[...locale]]/page.tsx',
  )
  for (const index of [0, 2, 4, 6])
    expect(routes[index]).toMatchObject({ action: 'review', target: null })
})

it('keeps the public default URL and maps redundant prefixes without changing internal destinations', () => {
  const inventory = {
    app: 'src/app',
    warnings: [],
    files: ['src/app/page.tsx', 'src/app/(site)/post/[id]/page.tsx', 'src/app/api/route.ts'],
  }
  const policy = { locales: ['en', 'pl'], defaultLocale: 'pl', prefix: 'as-needed' } as const
  const rows = routePlan(inventory, policy)
  expect(rows).toMatchObject([
    { action: 'prefix', defaultTarget: '/', defaultRedirect: { from: '/pl', to: '/' } },
    {
      action: 'prefix',
      target: '/[locale]/post/[id]',
      defaultTarget: '/post/[id]',
      defaultRedirect: { from: '/pl/post/[id]', to: '/post/[id]' },
      destination: 'src/app/[locale]/(site)/post/[id]/page.tsx',
    },
    { action: 'keep', target: '/api' },
  ])
  expect(rows[2]).not.toHaveProperty('defaultRedirect')
  expect(routePlan(inventory, { ...policy, prefix: 'always' })[0]).toMatchObject({
    defaultTarget: '/pl',
    defaultRedirect: null,
  })
})

it.each([
  ['shop/[id]', 'pl/shop/legacy'],
  ['shop/item', 'en/shop/[id]'],
  ['shop', 'pl/shop/[[...parts]]'],
  ['shop/x/y', '[lang]/shop/[...parts]'],
  ['shop/x', '[...all]'],
  ['shop/[[...items]]', 'en/shop'],
])('flags an overlap between %s and a legacy address %s', (page, legacy) => {
  const rows = plan(page + '/page.tsx', legacy + '/route.ts')
  expect(rows[0]).toMatchObject({ action: 'review', target: null, destination: null })
  expect(rows[0]?.reason).toContain('/' + legacy)
})
it('distinguishes required catch-alls and different static segments', () => {
  const rows = plan('shop/page.tsx', 'en/shop/[...parts]/route.ts', 'pl/items/[id]/page.tsx')
  expect(rows[0]?.action).toBe('prefix')
})

const shop = {
  app: 'app',
  warnings: [],
  files: ['app/page.tsx', 'app/(shop)/products/[id]/[[...more]]/page.tsx', 'app/api/cart/route.ts'],
}
const settings = {
  locales: ['en', 'pl'],
  defaultLocale: 'pl',
  prefix: 'as-needed',
  basePath: '/portal',
  slugs: { pl: { products: 'produkty' } },
} as const
it('mounts public paths under basePath and translates only literal segments', () => {
  const rows = routePlan(shop, settings)
  expect(rows).toMatchObject([
    {
      current: '/portal',
      defaultTarget: '/portal',
      defaultRedirect: { from: '/portal/pl', to: '/portal' },
    },
    {
      current: '/portal/products/[id]/[[...more]]',
      defaultTarget: '/portal/produkty/[id]/[[...more]]',
      defaultRedirect: {
        from: '/portal/pl/produkty/[id]/[[...more]]',
        to: '/portal/produkty/[id]/[[...more]]',
      },
      destination: 'app/[locale]/(shop)/products/[id]/[[...more]]/page.tsx',
    },
    {
      current: '/portal/api/cart',
      target: '/portal/api/cart',
      destination: 'app/api/cart/route.ts',
    },
  ])
})
it('previews distinct language domains without locale prefixes', () => {
  const policy = {
    ...settings,
    prefix: 'domain',
    domains: { pl: 'shop.pl', en: 'shop.example' },
  } as const
  expect(routePlan(shop, policy)[1]).toMatchObject({
    defaultTarget: 'https://shop.pl/portal/produkty/[id]/[[...more]]',
    defaultRedirect: null,
    targets: {
      pl: 'https://shop.pl/portal/produkty/[id]/[[...more]]',
      en: 'https://shop.example/portal/products/[id]/[[...more]]',
    },
  })
})
it('blocks both ambiguous localized destinations and conflicts with existing handlers', () => {
  const inventory = {
    ...shop,
    files: [
      'app/products/[id]/page.tsx',
      'app/produkty/sale/page.tsx',
      'app/cart/page.tsx',
      'app/pl/koszyk/route.ts',
    ],
  }
  const rows = routePlan(inventory, {
    ...settings,
    slugs: { pl: { products: 'produkty', cart: 'koszyk' } },
  })
  expect(rows.map((row) => row.action)).toEqual(['review', 'review', 'review', 'keep'])
})
it('blocks reserved slugs, locale captures and overlapping unprefixed handlers', () => {
  for (const slug of ['api', 'webhooks', 'en', 'callback']) {
    const rows = routePlan(
      { ...shop, files: ['app/products/page.tsx', 'app/callback/route.ts'] },
      { ...settings, slugs: { pl: { products: slug } } },
    )
    expect(rows[0]?.action).toBe('review')
  }
})

it('plans self-canonical URLs, reciprocal alternates and negotiated legacy destinations', () => {
  const policy = { ...settings, siteDomain: 'shop.example', prefix: 'always' } as const
  expect(routePlan(shop, policy)[1]).toMatchObject({
    seo: {
      canonical: {
        pl: 'https://shop.example/portal/pl/produkty/[id]/[[...more]]',
        en: 'https://shop.example/portal/en/products/[id]/[[...more]]',
      },
      hreflang: {
        pl: 'https://shop.example/portal/pl/produkty/[id]/[[...more]]',
        en: 'https://shop.example/portal/en/products/[id]/[[...more]]',
        'x-default': 'https://shop.example/portal/pl/produkty/[id]/[[...more]]',
      },
    },
    redirects: [
      {
        from: '/portal/products/[id]/[[...more]]',
        status: 307,
        byLocale: {
          pl: '/portal/pl/produkty/[id]/[[...more]]',
          en: '/portal/en/products/[id]/[[...more]]',
        },
      },
    ],
  })
})
it('uses direct redirects and withholds absolute SEO links until the host is known', () => {
  const rows = routePlan(shop, settings)
  expect(rows[0]).toMatchObject({
    seo: null,
    redirects: [{ from: '/portal/pl', to: '/portal', status: 308 }],
  })
  expect(rows[1]).toMatchObject({
    redirects: [
      {
        from: '/portal/products/[id]/[[...more]]',
        to: '/portal/produkty/[id]/[[...more]]',
        status: 308,
      },
      {
        from: '/portal/pl/produkty/[id]/[[...more]]',
        to: '/portal/produkty/[id]/[[...more]]',
        status: 308,
      },
    ],
  })
  expect(rows[2]).not.toHaveProperty('seo')
  expect(rows[2]).not.toHaveProperty('redirects')
})
it('keeps domain redirects on the original host and omits unchanged links', () => {
  const policy = {
    ...settings,
    prefix: 'domain',
    domains: { pl: 'shop.pl', en: 'shop.example' },
  } as const
  const rows = routePlan(shop, policy)
  expect(rows[0]).toMatchObject({ redirects: [] })
  expect(rows[1]).toMatchObject({
    seo: { hreflang: { 'x-default': 'https://shop.pl/portal/produkty/[id]/[[...more]]' } },
    redirects: [
      {
        from: 'https://shop.pl/portal/products/[id]/[[...more]]',
        to: 'https://shop.pl/portal/produkty/[id]/[[...more]]',
        status: 308,
      },
    ],
  })
})
it('withholds redirect suggestions for overlapping source patterns or swapped addresses', () => {
  const rows = routePlan(
    { ...shop, files: ['app/shop/[id]/page.tsx', 'app/shop/sale/page.tsx'] },
    { ...settings, prefix: 'always' },
  )
  for (const row of rows)
    expect(row).toMatchObject({ redirects: [], redirectWarning: expect.any(String) })
  const swaps = routePlan(
    { ...shop, files: ['app/a/page.tsx', 'app/b/page.tsx'] },
    { ...settings, slugs: { pl: { a: 'b', b: 'a' } } },
  )
  for (const row of swaps) {
    expect(row.action).toBe('review')
    expect(row).not.toHaveProperty('redirects')
  }
})

it('withholds file and redirect proposals for public asset and webhook paths', () => {
  const rows = plan(
    'assets/logo/page.tsx',
    'images/logo.svg/page.tsx',
    'webhook/page.tsx',
    'docs/v1.0/intro/page.tsx',
  )
  expect(rows.map((row) => row.action)).toEqual(['review', 'review', 'review', 'prefix'])
})
