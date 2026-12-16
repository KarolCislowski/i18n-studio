import { expect, it } from 'vitest'
import { discoverPages, resolvePage } from './viewRoutes'

it('discovers grouped pages once without API handlers, slots or intercepted routes', () => {
  const pages = discoverPages({
    app: 'src/app',
    warnings: [],
    files: [
      '(public)/page.tsx',
      '(user)/settings/page.jsx',
      '@modal/settings/page.tsx',
      '(..)photo/page.tsx',
      'api/route.ts',
      '_hidden/page.tsx',
      '[team]/[...path]/page.tsx',
      'blog/[[...parts]]/page.js',
    ].map((file) => 'src/app/' + file),
  })
  expect(pages.map((page) => page.pattern)).toEqual([
    '/',
    '/[team]/[...path]',
    '/blog/[[...parts]]',
    '/settings',
  ])
  const team = pages[1]!
  expect(resolvePage(team, ['abc', 'guide/intro'])).toBe('/abc/guide/intro')
  expect(resolvePage(team, ['abc', ''])).toBeUndefined()
  expect(resolvePage(team, ['abc/def', 'ok'])).toBeUndefined()
  expect(resolvePage(team, ['abc', 'ok/..'])).toBeUndefined()
  expect(resolvePage(pages[2]!, [''])).toBe('/blog')
  expect(resolvePage(pages[2]!, ['a/b'])).toBe('/blog/a/b')
})
