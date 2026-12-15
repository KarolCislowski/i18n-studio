import { expect, it } from 'vitest'
import { isSelection as validate } from './selection'

const isSelection = (value: unknown) => validate(value, ['sv', 'pl'])
const selection = {
  type: 'i18n:select',
  key: 'ui.checkout.pay',
  locale: 'sv',
  values: { pl: 'Zapłać', sv: 'Betala' },
}

it('accepts a selection with raw catalog values', () => {
  expect(isSelection(selection)).toBe(true)
})
it.each([
  null,
  {},
  { ...selection, type: 'other' },
  { ...selection, key: '' },
  { ...selection, locale: 'en' },
  { ...selection, values: { sv: 42 } },
])('ignores malformed selections (%j)', (value) => {
  expect(isSelection(value)).toBe(false)
})

it('accepts a known active locale even if only the other locale has a translation', () => {
  expect(isSelection({ ...selection, values: { pl: 'Zapłać' } })).toBe(true)
})

it('validates the element translation choices', () => {
  const parts = [{ label: 'Placeholder', key: selection.key }]
  expect(isSelection({ ...selection, parts })).toBe(true)
  expect(isSelection({ ...selection, parts: [{ label: 'Label', key: 42 }] })).toBe(false)
  expect(isSelection({ ...selection, parts: [{ label: 'Label', key: 'unrelated' }] })).toBe(false)
})
