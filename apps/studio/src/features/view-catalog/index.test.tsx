import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import ViewCatalog from './index'

it('marks the active view in the catalog', () => {
  expect(
    renderToStaticMarkup(
      <ViewCatalog
        current="/cart"
        views={[{ name: 'Cart', path: '/cart' }]}
        onOpen={() => undefined}
      />,
    ),
  ).toContain('aria-current="page"')
})

it('renders the configured views and marks only the selected variant', () => {
  const html = renderToStaticMarkup(
    <ViewCatalog
      views={[
        { name: 'Cart', path: '/cart' },
        { name: 'Empty cart', path: '/cart?empty=1' },
      ]}
      current="/cart?empty=1"
      onOpen={() => undefined}
    />,
  )
  expect(html).toContain('Empty cart')
  expect(html).not.toContain('Checkout')
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
})
