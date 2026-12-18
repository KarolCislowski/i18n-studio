import { expect, it } from 'vitest'
import { migration } from './migration'

const page = 'src/app/(public)/jobs/[id]/page.tsx'
const nav = '@workspace/libs/shared/ui/src/Nav.tsx'
const item = (path: string, excluded = false) => ({ path, excluded, namespaces: [] as string[] })
const start = { ...item(page), canIntroduce: true }
const rows = [start, item(page), { ...item(nav), namespaces: ['nav'] }, item(nav, true)]
const keys = [{ uses: [{ path: page }, { path: page }, { path: nav }] }, { uses: [] }]
const packages = ['libs/shared/ui']

it('measures direct call sites and counts manual labels once, leaving exclusions outside the total', () => {
  const result = migration(rows, keys, packages, false)
  expect(result.total).toMatchObject({ linked: 3, ready: 2, manual: 1, excluded: 1, percent: 50 })
  expect(result.workspaces.map(({ name, percent }) => [name, percent])).toEqual([
    ['Application', 50],
    ['libs/shared/ui', 50],
  ])
  expect(
    result.pages.map(({ name, linked, ready, manual }) => [name, linked, ready, manual]),
  ).toEqual([['/jobs/[id]', 2, 1, 1]])
})
it('keeps shared layouts, feature files and workspace pages out of route totals', () => {
  const result = migration(
    [
      item('app/page.jsx'),
      item('src/app/layout.tsx'),
      item('src/features/cart/index.tsx'),
      item('@workspace/libs/shared/ui/app/page.tsx'),
    ],
    [],
    packages,
    false,
  )
  expect(result.pages.map(({ name, manual }) => [name, manual])).toEqual([['/', 1]])
  expect(result.workspaces[0]?.manual).toBe(3)
  expect(result.total.manual).toBe(4)
})
it('distinguishes no work from zero progress and avoids reporting completion when a label remains', () => {
  expect(migration([], [], [], false).total.percent).toBeNull()
  expect(migration([item(nav, true)], [], packages, false).total.percent).toBeNull()
  expect(migration([start], [], [], false).total.percent).toBe(0)
  expect(migration([], keys, packages, false).total.percent).toBe(100)
  expect(
    migration([start], [{ uses: Array(1000).fill({ path: page }) }], [], false).total.percent,
  ).toBeLessThan(100)
})
it('suppresses misleading percentages globally and in each scope when scans are incomplete', () => {
  const result = migration(rows, keys, packages, true)
  expect(result.total.percent).toBeNull()
  expect(result.pages[0]?.percent).toBeNull()
  expect(result.workspaces[1]?.percent).toBeNull()
})
it('limits the current preview to marked occurrences, not every label in their files', () => {
  const first = { ...start, occurrence: 'one' }
  const second = { ...start, occurrence: 'two' }
  const result = migration([first, second], keys, packages, false, {
    occurrences: new Set(['one']),
    keys: ['a', 'a', 'b'],
  })
  expect(result.preview).toMatchObject({ ready: 1, linked: 2, percent: null })
  expect(result.contains('preview', first)).toBe(true)
  expect(result.contains('preview', second)).toBe(false)
  expect(result.total.linked).toBe(3)
})
