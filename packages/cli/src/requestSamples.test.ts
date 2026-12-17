import { it, expect, vi, afterEach } from 'vitest'
import { requestSamples } from './requestSamples'
const defaults = { 'cart.price': { amount: 99, currency: 'SEK' }, 'cart.items': { count: 1 } }
const payload = (amount: number) =>
  JSON.stringify({ locale: 'sv', key: 'cart.price', values: { amount, currency: 'EUR' } })
afterEach(() => vi.unstubAllEnvs())
it('isolates concurrent renders by request and only replaces the matching label', async () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  const results = await Promise.all(
    [payload(0), payload(2.5), undefined].map(async (raw) => {
      const args = requestSamples(raw, 'sv', defaults)
      await Promise.resolve()
      return args['cart.price'].amount
    }),
  )
  expect(results).toEqual([0, 2.5, 99])
  expect(requestSamples(payload(0), 'sv', defaults)['cart.items']).toEqual({ count: 1 })
  expect(defaults['cart.price']).toEqual({ amount: 99, currency: 'SEK' })
})
it('requires Studio development, matching locale and exact safe argument types', () => {
  vi.stubEnv('NODE_ENV', 'development')
  vi.stubEnv('I18N_STUDIO_ORIGIN', '')
  expect(requestSamples(payload(1), 'sv', defaults)).toBe(defaults)
  vi.stubEnv('I18N_STUDIO_ORIGIN', 'http://localhost:4400')
  expect(requestSamples(payload(1), 'pl', defaults)).toBe(defaults)
  for (const raw of [
    '{',
    'null',
    [payload(1)],
    payload(1).replace('cart.price', '__proto__'),
    payload(1).replace('EUR', 'x'.repeat(2048)),
    payload(1).replace(':1', ':1e999'),
    payload(1).replace(':1', ':"1"'),
    payload(1).replace('currency', 'extra'),
    payload(1).replace(':1', ':1,"extra":2'),
  ])
    expect(requestSamples(raw, 'sv', defaults)).toBe(defaults)
  vi.stubEnv('NODE_ENV', 'production')
  expect(requestSamples(payload(1), 'sv', defaults)).toBe(defaults)
})
