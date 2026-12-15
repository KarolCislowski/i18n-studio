import { expect, it } from 'vitest'
import { suggestRoutes } from './suggestRoutes'

const views = [
  { name: 'Home', path: '/' },
  { name: 'Coffee shop', path: '/shop' },
]
const recent = ['/shop/sol?size=2#notes', '/shop']
it('ranks recent paths first and keeps the configured label without duplicate rows', () => {
  expect(suggestRoutes(views, recent, '')).toEqual([
    { path: recent[0], recent: true },
    { name: 'Coffee shop', path: '/shop', recent: true },
    { name: 'Home', path: '/', recent: false },
  ])
})
it('matches a trimmed fragment of the path or configured view name', () => {
  expect(suggestRoutes(views, recent, '  COFFEE ').map((item) => item.path)).toEqual(['/shop'])
  expect(suggestRoutes(views, recent, '#Notes').map((item) => item.path)).toEqual([recent[0]])
  expect(suggestRoutes(views, recent, 'another')).toEqual([])
})
