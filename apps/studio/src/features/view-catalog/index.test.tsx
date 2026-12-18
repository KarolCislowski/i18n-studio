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

it('opens the current route branch and folds unrelated branches in large catalogs', () => {
  const html = renderToStaticMarkup(
    <ViewCatalog
      views={[
        ...Array.from({ length: 20 }, (_, id) => ({ name: 'Product ' + id, path: '/shop/' + id })),
        { name: 'Cart', path: '/account/cart' },
        { name: 'Empty cart', path: '/account/cart?empty=1' },
      ]}
      current="/account/cart?empty=1"
      onOpen={() => undefined}
    />,
  )
  expect(html).toContain('Filter views')
  expect(html).toContain('aria-expanded="false"')
  expect(html).not.toContain('Product 19')
  expect(html).toContain('Empty cart')
  expect(html.match(/aria-current="page"/g)).toHaveLength(1)
})
