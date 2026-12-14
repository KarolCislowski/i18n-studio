import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import Checkout from './index'

it.each([
  ['pl', 'Zapłać'],
  ['sv', 'Betala'],
] as const)('renders the %s payment label', (locale, label) => {
  expect(renderToStaticMarkup(<Checkout locale={locale} />)).toContain(label)
})

it('omits inspection metadata by default', () => {
  expect(renderToStaticMarkup(<Checkout locale="sv" />)).not.toContain('data-i18n-key')
})

it('renders an empty cart variant with no payment actions', () => {
  const html = renderToStaticMarkup(<Checkout locale="pl" empty />)
  expect(html).toContain('Twój koszyk jest pusty')
  expect(html).not.toContain('<button')
})

it.each([
  ['pl', '1 produkt'],
  ['sv', '1 vara'],
] as const)('renders the cart count for %s', (locale, text) => {
  expect(renderToStaticMarkup(<Checkout locale={locale} />)).toContain(text)
})
