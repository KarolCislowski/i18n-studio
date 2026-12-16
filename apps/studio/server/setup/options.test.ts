import { it, expect } from 'vitest'
import { setupOptions } from './options'

it('accepts a fixed loopback port with or without browser launch', () => {
  expect(setupOptions([])).toEqual({ port: 0, open: true })
  expect(setupOptions(['--port', '4401'])).toEqual({ port: 4401, open: true })
  expect(setupOptions(['--no-open', '--port', '4401'])).toEqual({ port: 4401, open: false })
})
it('rejects invalid and ambiguous wizard arguments', () => {
  for (const args of [
    ['--port'],
    ['--port', '0'],
    ['--port', '65536'],
    ['--port', '44x'],
    ['--port', '1', '--port', '2'],
    ['--no-open', '--no-open'],
    ['--host', '0.0.0.0'],
  ])
    expect(() => setupOptions(args)).toThrow(/Usage/)
})
