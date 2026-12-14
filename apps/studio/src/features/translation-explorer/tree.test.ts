import { expect, it } from 'vitest'
import { buildTree } from './tree'
it('groups full paths under their own namespaces', () => {
  const tree = buildTree(['views.cart.title', 'ui.cart.title', 'ui.cart.pay'])
  expect([...tree.children.keys()]).toEqual(['views', 'ui'])
  const cart = tree.children.get('ui')?.children.get('cart')
  expect(cart?.children.get('title')?.key).toBe('ui.cart.title')
  expect(cart?.children.size).toBe(2)
})
