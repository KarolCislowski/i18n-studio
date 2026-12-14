import { expect, it } from 'vitest'
import { buildTree, suggestKeys } from './tree'
it('groups full paths under their own namespaces', () => {
  const tree = buildTree(['views.cart.title', 'ui.cart.title', 'ui.cart.pay'])
  expect([...tree.children.keys()]).toEqual(['views', 'ui'])
  const cart = tree.children.get('ui')?.children.get('cart')
  expect(cart?.children.get('title')?.key).toBe('ui.cart.title')
  expect(cart?.children.size).toBe(2)
})

const catalog = buildTree([
  'views.cart.title',
  'ui.cart.save',
  'ui.cart.cancel',
  'ui.common.pay',
  'ui.cart.save',
])
it('suggests only immediate children and appends a dot for namespaces', () => {
  expect(suggestKeys(catalog, '')).toEqual([
    { name: 'ui', value: 'ui.', namespace: true },
    { name: 'views', value: 'views.', namespace: true },
  ])
  expect(suggestKeys(catalog, 'ui.').map((item) => item.value)).toEqual(['ui.cart.', 'ui.common.'])
  expect(suggestKeys(catalog, 'ui.cart.').map((item) => item.value)).toEqual([
    'ui.cart.cancel',
    'ui.cart.save',
  ])
})
it('filters the last segment while preserving the original path and spelling', () => {
  expect(suggestKeys(catalog, 'ui.cart.SA')).toEqual([
    { name: 'save', value: 'ui.cart.save', namespace: false },
  ])
  expect(suggestKeys(catalog, 'ui.cart')).toEqual([
    { name: 'cart', value: 'ui.cart.', namespace: true },
  ])
})
it.each(['ui.new.', 'ui..', 'ui.cart.save.', 'ui.cart.save', 'unknown', '.'])(
  'leaves %s free for manual entry',
  (value) => {
    expect(suggestKeys(catalog, value)).toEqual([])
  },
)
