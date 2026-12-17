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
  '{time, date, custom}',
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
it('previews UTC instants across midnight and the Warsaw daylight saving boundary', () => {
  const message = readInterpolation('{day, date} {clock, time, short}')!
  const values = { day: '2026-03-28T23:30', clock: '2026-03-29T00:30' }
  expect(message?.preview('en-GB', values, 'Europe/Warsaw')).toBe('29/03/2026 01:30')
  expect(message.preview('en-GB', { ...values, clock: '2026-03-29T01:30' }, 'Europe/Warsaw')).toBe(
    '29/03/2026 03:30',
  )
  expect(message.preview('en-GB', values)).toBe('28/03/2026 00:30')
  expect(message.preview('en-GB', { ...values, day: '2026-02-30T00:00' })).toBeNull()
  expect(message.preview('en-GB', values, 'Mars/Clock')).toBeNull()
})
it('uses currency precision and checks the currency code across translations', () => {
  const usd = readInterpolation('{cost, number, ::currency/USD}')!
  const yen = readInterpolation('{cost, number, ::currency/JPY}')!
  expect(usd?.preview('en-US', { cost: '123.456' })).toBe('$123.46')
  expect(yen.preview('en-US', { cost: '123.456' })).toBe('¥123')
  expect(usd.matches(yen.variables)).toBe(false)
  expect(readInterpolation('{cost, number, ::currency/USD compact-short}')).toBeNull()
})
