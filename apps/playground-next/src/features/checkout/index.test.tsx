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

it('renders an empty cart variant with its own key and no payment actions', () => {
  const html = renderToStaticMarkup(<Checkout locale="pl" inspect empty />)
  expect(html).toContain('views.checkout.empty')
  expect(html).toContain('Twój koszyk jest pusty')
  expect(html).not.toContain('<button')
})
