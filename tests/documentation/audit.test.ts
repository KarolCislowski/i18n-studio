import { expect, it } from 'vitest'
import { audit, type DocumentInfo } from './audit'

const documents: DocumentInfo[] = [
  {
    path: '/',
    ids: ['overview'],
    links: ['#overview', '/docs/#start', 'https://example.org/'],
    assets: ['/guide.jpg'],
  },
  { path: '/docs/', ids: ['start'], links: ['../'], assets: [] },
]
it('allows local and cross-page anchors, relative paths and existing assets', () => {
  expect(audit(documents, ['/', '/docs/'], ['/guide.jpg'])).toEqual([])
})
it('reports broken links, missing assets and unreachable or unlisted pages', () => {
  const broken = {
    path: '/docs/',
    ids: [],
    links: ['/lost/', '/missing.pdf'],
    assets: ['/blank.png'],
  }
  expect(
    audit(
      [documents[0]!, broken, { path: '/orphan/', ids: [], links: [], assets: [] }],
      ['/', '/docs/', '/planned/'],
      ['/guide.jpg'],
    ),
  ).toEqual(
    expect.arrayContaining([
      'Missing page /planned/',
      'Unlisted page /orphan/',
      'Unreachable page /orphan/',
      '/ → /docs/#start',
      '/docs/ → /lost/',
      '/docs/ → /missing.pdf',
      '/docs/ → /blank.png',
    ]),
  )
})
