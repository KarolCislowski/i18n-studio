import { expect, it } from 'vitest'
import { recordSave, type History } from './history'

function save(
  history: History | undefined,
  value: string,
  next: string,
  action: 'save' | 'undo' = 'save',
) {
  return recordSave(history, { value, replacedAt: 123, action }, next)
}
it('steps back through saves and keeps undone versions available for recovery', () => {
  const first = save(undefined, 'A', 'B')
  const second = save(first, 'B', 'C')
  const undo = save(second, 'C', 'B', 'undo')
  expect(undo.undo.map((v) => v.value)).toEqual(['A'])
  expect(undo.versions.map((v) => v.value)).toEqual(['C', 'B', 'A'])
  expect(save(undo, 'B', 'A', 'undo').undo).toEqual([])
  expect(save(undo, 'B', 'D').undo.map((v) => v.value)).toEqual(['B', 'A'])
})
it('starts a new undo chain when the baseline changed externally', () => {
  const first = save(undefined, 'A', 'B')
  const next = save(first, 'External', 'C')
  expect(next.undo.map((v) => v.value)).toEqual(['External'])
  expect(next.versions.map((v) => v.value)).toEqual(['External', 'A'])
})
it('bounds history and undo to the latest twenty edits including empty text', () => {
  let history = save(undefined, '0', '1')
  for (let i = 1; i <= 21; i++) history = save(history, String(i), String(i + 1))
  expect(history.versions).toHaveLength(20)
  expect(history.undo).toHaveLength(20)
  expect(history.versions.at(-1)?.value).toBe('2')
  expect(save(undefined, '', 'A').undo[0]?.value).toBe('')
})
