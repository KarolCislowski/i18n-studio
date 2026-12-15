import { it, expect } from 'vitest'
import { readInterpolation } from './interpolation'

it('recognizes repeated arguments and formats numbers by locale', () => {
  const message = readInterpolation("{name}, {qty, number} × {name} '{literal}'")
  expect(message?.variables).toEqual([
    { name: 'name', type: 'text' },
    { name: 'qty', type: 'number' },
  ])
  expect(message?.preview('pl', { name: 'Ada', qty: '2.5' })).toBe('Ada, 2,5 × Ada {literal}')
  expect(message?.preview('pl', { name: 'Ada' })).toBeNull()
  expect(message?.preview('pl', { name: 'Ada', qty: 'abc' })).toBeNull()
})
it.each([
  '{broken',
  '{n, plural, other {#}}',
  '<b>{name}</b>',
  '{x} {x, number}',
  '{time, date}',
  '{n, number, percent}',
])('leaves advanced or invalid messages in source mode: %s', (source) => {
  expect(readInterpolation(source)).toBeNull()
})
it('accepts different word order and detects missing or mistyped variables', () => {
  const variables = readInterpolation('{name} {n, number}')!.variables
  expect(readInterpolation('{n, number} {name}')?.matches(variables)).toBe(true)
  expect(readInterpolation('{n} {name}')?.matches(variables)).toBe(false)
  expect(readInterpolation('{name}')?.matches(variables)).toBe(false)
  expect(readInterpolation('Hello')?.matches(variables)).toBe(false)
})
