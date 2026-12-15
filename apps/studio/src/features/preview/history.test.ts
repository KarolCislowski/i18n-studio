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

it('keeps recent distinct addresses across back navigation and new branches', () => {
  const shop = createHistory('/shop')
  const sol = shop.visit('/shop/sol?size=2#notes')
  const cart = sol.visit('/shop/cart')
  const next = cart.back?.().visit('/shop/luna')
  expect(next?.recent).toEqual(['/shop/sol?size=2#notes', '/shop/cart', '/shop'])
  expect(next?.visit('/shop').recent).toEqual([
    '/shop/luna',
    '/shop/sol?size=2#notes',
    '/shop/cart',
  ])
  expect(shop.recent).toEqual([])
})

it('limits recent suggestions without truncating the back stack', () => {
  let page = createHistory('/0')
  for (let i = 1; i <= 12; i++) page = page.visit('/' + i)
  expect(page.recent).toHaveLength(10)
  for (let i = 1; i <= 12; i++) page = page.back?.() ?? page
  expect(page.route).toBe('/0')
})
