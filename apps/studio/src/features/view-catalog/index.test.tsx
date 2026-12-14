import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import ViewCatalog from './index'

it('links to the local checkout playground', () => {
  expect(renderToStaticMarkup(<ViewCatalog />)).toContain('href="http://localhost:3000/checkout"')
})
