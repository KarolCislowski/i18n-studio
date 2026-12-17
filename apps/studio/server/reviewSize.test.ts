import { randomUUID } from 'node:crypto'
import { expect, it } from 'vitest'
import { selectionSize } from './reviewSize'

it('only discounts a list of occurrence IDs from the normal request budget', () => {
  const ids = Array.from({ length: 2000 }, () => randomUUID())
  const input = { ids, values: { pl: 'Wyślij' } }
  expect(selectionSize(input)).toBe(JSON.stringify(ids).length - 2)
  expect(selectionSize({ ids: [...ids, 'x'.repeat(10000)] })).toBe(0)
  expect(selectionSize({ ids: ['-'.repeat(36)] })).toBe(0)
  expect(selectionSize({ id: ids[0] })).toBe(0)
  expect(selectionSize({ ids: [] })).toBe(0)
})
