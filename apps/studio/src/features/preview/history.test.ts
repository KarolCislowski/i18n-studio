import { expect, it } from 'vitest'
import { createHistory } from './history'

it('retains future routes on reload and drops them when a new page is visited', () => {
  const first = createHistory('/shop')
  expect(first.back).toBeUndefined()
  const product = first.visit('/shop/sol?size=2#notes')
  const cart = product.visit('/shop/cart')
  expect(cart.forward).toBeUndefined()
  const previous = cart.back?.()
  expect(previous?.route).toBe('/shop/sol?size=2#notes')
  expect(previous?.visit(product.route).forward?.().route).toBe('/shop/cart')
  expect(previous?.visit('/shop/duna').forward).toBeUndefined()
  expect(previous?.back?.().route).toBe('/shop')
})

it('updates replaced addresses and follows native history traversal without adding a duplicate', () => {
  const shop = createHistory('/shop')
  const filtered = shop.visit('/shop?q=sol', 'replace')
  expect(filtered.back).toBeUndefined()
  const product = filtered.visit('/shop/sol')
  const back = product.visit(filtered.route, 'traverse')
  expect(back.forward?.().route).toBe('/shop/sol')
  expect(back.back).toBeUndefined()
  expect(back.visit(product.route, 'traverse').back?.().route).toBe(filtered.route)
})
