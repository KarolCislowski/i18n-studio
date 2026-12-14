import { renderToStaticMarkup } from 'react-dom/server'
import { expect, it } from 'vitest'
import ViewCatalog from './index'

it('marks the active view in the catalog', () => {
  expect(renderToStaticMarkup(<ViewCatalog onOpen={() => undefined} />)).toContain(
    'aria-current="page"',
  )
})
