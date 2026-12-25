import { expect, it } from 'vitest'
import { fit, transform } from './geometry'

const screen = { width: 1200, height: 900 }
const rect = { x: 100, y: 120, width: 600, height: 400 }
it.each([
  ['n', 100, 140, 600, 380],
  ['s', 100, 120, 600, 420],
  ['w', 130, 120, 570, 400],
  ['e', 100, 120, 630, 400],
  ['nw', 130, 140, 570, 380],
  ['ne', 100, 140, 630, 380],
  ['sw', 130, 120, 570, 420],
  ['se', 100, 120, 630, 420],
] as const)('keeps the opposite side fixed during %s resize', (edge, x, y, width, height) => {
  expect(transform(rect, edge, 30, 20, screen)).toEqual({ x, y, width, height })
})
it('clamps a corner at minimum size without moving its anchor', () => {
  expect(transform(rect, 'nw', 2000, 2000, screen)).toEqual({
    x: 360,
    y: 300,
    width: 340,
    height: 220,
  })
  expect(transform(rect, 'se', 2000, 2000, screen)).toEqual({ ...rect, width: 1100, height: 780 })
})
it('recovers offscreen windows even below minimum size', () => {
  expect(fit({ ...rect, x: -500, y: 5000 }, { width: 310, height: 210 })).toEqual({
    x: 0,
    y: 0,
    width: 310,
    height: 210,
  })
  expect(transform(rect, 'move', -3000, 5000, screen)).toEqual({ ...rect, x: 0, y: 500 })
})
