import { expect, it } from 'vitest'
import IntlMessageFormat from 'intl-messageformat'
import { pseudoCatalog } from '../../index'

const sv = { cart: { title: 'Cart', blank: '  ', price: '{amount, number} {currency}' } }
const pl = { cart: { title: 'Koszyk', pay: 'Zapłać', blank: 'Test' }, extra: { link: 'Link' } }
it('transforms only literal ranges in nested ICU and preserves source syntax', () => {
  const label =
    '{role, select, admin {<link>Hello {name}</link> {n, plural, one {# item} other {# items}}} other {Guest}}'
  const source = {
    label,
    quote: "You''re '{here}'",
    rank: '{rank, selectordinal, one {#st} other {#th}}',
  }
  const result = pseudoCatalog(source, [source], 'accent')
  expect(result.label).toContain('{role, select, admin {<link>')
  expect(result.label).toContain('{name}</link> {n, plural, one {# ')
  expect(result.label).not.toContain('Hello')
  expect(result.quote).toContain("''")
  expect(result.rank).toContain('{rank, selectordinal, one {#')
  expect(
    new IntlMessageFormat(result.label, 'en').format({
      role: 'admin',
      name: 'Ada',
      n: 3,
      link: (parts: string[]) => parts.join(''),
    }),
  ).toContain('Ada 3')
  expect(source.label).toBe(label)
})
it('expands literal text while leaving formatter arguments and invalid drafts alone', () => {
  const original = { ...sv.cart, broken: '{broken' }
  const sample = pseudoCatalog(original, [original], 'expand')
  expect(sample.title.length).toBeGreaterThan(original.title.length)
  expect(sample.price).toBe(original.price)
  expect(sample.broken).toBe(original.broken)
})
it('shows full key paths and synthesizes absent branches for missing-only checks', () => {
  const preview = pseudoCatalog(sv, [sv, pl], 'missing')
  expect(preview).toEqual({
    cart: { title: 'Cart', price: sv.cart.price, blank: '⟦cart.blank⟧', pay: '⟦cart.pay⟧' },
    extra: { link: '⟦extra.link⟧' },
  })
  expect(pseudoCatalog(sv, [sv, pl], 'keys').cart.title).toBe('cart.title')
  expect(sv.cart).not.toHaveProperty('pay')
})
it.each([undefined, 'off', 'rtl', 'invalid', ['accent']])(
  'leaves catalogs untouched for %s',
  (mode) => {
    expect(pseudoCatalog(sv, [sv, pl], mode)).toBe(sv)
  },
)
it('preserves source order for numeric select options', () => {
  const source = { label: '{code, select, 2 {Beta} 1 {Alpha} other {Guest}}' }
  expect(pseudoCatalog(source, [source], 'accent').label).toBe(
    '{code, select, 2 {Ɓéţå} 1 {Åļþħå} other {Ğüéšţ}}',
  )
})
it('displays ICU-like key names as text instead of requesting extra arguments', () => {
  const name = "cart's {name} <b>"
  const messages = { [name]: 'Title' }
  const displayed = pseudoCatalog(messages, [messages], 'keys')[name]
  expect(new IntlMessageFormat(displayed, 'en').format()).toBe(name)
})
