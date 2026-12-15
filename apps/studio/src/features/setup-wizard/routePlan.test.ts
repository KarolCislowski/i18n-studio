import { expect, it } from 'vitest'
import { routePlan } from './routePlan'

function plan(...paths: string[]) {
  return routePlan({ app: 'app', files: paths.map((path) => 'app/' + path), warnings: [] }, [
    'en',
    'pl',
  ])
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
