import { it, expect } from 'vitest'
import { diff, markedLines } from './diff'
it('preserves both full files around separated edits and a missing final newline', () => {
  const from = 'first\r\nold\r\nsame\r\nlast\r\n'
  const to = 'first\r\nnew\r\nsame\r\nlast'
  const parts = diff(from, to)
  expect(
    parts
      .filter((p) => p.kind !== 'add')
      .map((p) => p.text)
      .join(''),
  ).toBe(from)
  expect(
    parts
      .filter((p) => p.kind !== 'remove')
      .map((p) => p.text)
      .join(''),
  ).toBe(to)
  expect(parts).toContainEqual({ kind: 'context', text: 'same\r\n' })
})

it('marks even blank changed lines without adding a phantom line at EOF', () => {
  expect(markedLines('\nabc\r\n', '+ ')).toBe('+ \n+ abc↵\n')
})
