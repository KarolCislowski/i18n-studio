import { expect, it } from 'vitest'
import { formatSample } from './presets'

it('uses locale conventions without changing the amount or currency', () => {
  const sample = { amount: '12345.6', currency: 'USD' }
  expect(formatSample('currency', sample, 'en-US')).toBe('$12,345.60')
  expect(formatSample('currency', sample, 'de-DE')).toBe('12.345,60\u00a0$')
  expect(formatSample('currency', { ...sample, currency: 'JPY' }, 'en-US')).toBe('¥12,346')
})
it('formats percentages, units, numbers and ranges', () => {
  expect(formatSample('percent', { percent: '12.5' }, 'en-US')).toBe('12.5%')
  expect(formatSample('unit', { value: '2', unit: 'kilometer' }, 'en-US')).toBe('2 kilometers')
  expect(formatSample('number', { value: '-12345.6' }, 'en-US')).toBe('-12,345.6')
  expect(formatSample('numberRange', { start: '3', end: '8' }, 'en-US')).toContain('8')
})
it('interprets samples as UTC instants and uses the selected time zone across a DST change', () => {
  const at = { instant: '2026-03-29T01:30', timeZone: 'Europe/Warsaw' }
  expect(formatSample('time', at, 'en-GB')).toBe('03:30')
  expect(formatSample('date', { ...at, timeZone: 'America/New_York' }, 'en-US')).toBe(
    'March 28, 2026',
  )
  expect(formatSample('dateRange', { start: '2026-03-29', end: '2026-03-31' }, 'en-GB')).toContain(
    '31',
  )
})
it('formats relative time, durations and lists', () => {
  expect(formatSample('relative', { value: '-1', unit: 'day' }, 'en-US')).toBe('yesterday')
  expect(formatSample('duration', { seconds: '3661' }, 'en-US')).toBe('1 hour, 1 minute, 1 second')
  expect(formatSample('list', { items: 'Ada\n \nOla\nJoe', type: 'conjunction' }, 'en-US')).toBe(
    'Ada, Ola, and Joe',
  )
})
it('rejects invalid input without silently defaulting to zero or the browser language', () => {
  expect(() => formatSample('number', { value: '' }, 'sv')).toThrow()
  expect(() => formatSample('number', { value: '2' }, 'zz-ZZ')).toThrow()
  expect(() => formatSample('currency', { amount: '12', currency: '?' }, 'pl')).toThrow()
  expect(() =>
    formatSample('dateRange', { start: '2026-02-01', end: '2026-01-01' }, 'sv'),
  ).toThrow()
  expect(() => formatSample('duration', { seconds: '-1' }, 'pl')).toThrow()
})
it('displays zero seconds instead of an empty duration', () => {
  expect(formatSample('duration', { seconds: '0' }, 'en-US')).toBe('0 seconds')
})
