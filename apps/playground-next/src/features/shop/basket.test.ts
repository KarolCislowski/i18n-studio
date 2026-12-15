import { expect, it } from 'vitest'
import { readBasket, summary, changeQuantity } from './basket'

it('restores valid lines without trusting unknown products or invalid quantities', () => {
  expect(readBasket('{"duna":2,"sol":-1,"fake":1,"rio":1.5}')).toEqual({ duna: 2 })
  expect(readBasket('{')).toEqual({})
  expect(readBasket('null')).toEqual({})
})

it('counts packs, applies the delivery threshold and drops removed lines', () => {
  const one = changeQuantity({}, 'duna', 1)
  expect(summary(one)).toMatchObject({ count: 1, subtotal: 149, delivery: 39, total: 188 })
  expect(summary(one, true).total).toBe(149)
  expect(summary(changeQuantity(one, 'duna', 1))).toMatchObject({
    count: 2,
    total: 298,
    delivery: 0,
  })
  expect(changeQuantity(one, 'duna', -1)).toEqual({})
  expect(summary({}).total).toBe(0)
})
