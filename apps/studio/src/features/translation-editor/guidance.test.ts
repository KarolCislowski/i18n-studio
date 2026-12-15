import { expect, it } from 'vitest'
import { guidance } from './guidance'
it('counts graphemes and checks whole terms in ICU literals without reporting variable names', () => {
  const terms = [
    { avoid: 'cart', preferred: 'basket' },
    { avoid: 'item', preferred: 'product' },
  ]
  expect(guidance('Cart items {item}', terms).warnings).toEqual(['Use “basket” instead of “cart”.'])
  expect(guidance('á👩‍💻', terms).count).toBe(2)
  expect(guidance('{n, plural, one {# item} other {# items}}', terms).warnings).toEqual([
    'Use “product” instead of “item”.',
  ])
  expect(guidance('{item', terms).warnings).toEqual([])
})
