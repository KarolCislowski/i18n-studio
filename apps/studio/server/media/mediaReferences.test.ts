import { it, expect } from 'vitest'
import { mediaReferences } from './mediaReferences'

it('resolves aliases without treating shadowed functions as media lookups', () => {
  expect(
    mediaReferences(
      'Hero.tsx',
      `import {useLocalizedMedia as local} from '../media/client'
 function Card(){const media=local(); return media('hero')}
 function Other(media:any){return media('unrelated')}
 function Footer(){const banner=local();const copy=banner; return copy.details('logo')}`,
    ),
  ).toEqual([
    { line: 2, key: 'hero' },
    { line: 4, key: 'logo' },
  ])
})
it('reports unsupported syntax as an incomplete media scan', () => {
  expect(() => mediaReferences('Page.tsx', "const m=useLocalizedMedia(); m('broken'")).toThrow()
})
