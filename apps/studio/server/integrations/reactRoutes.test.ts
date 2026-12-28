import shop from '../../../../apps/playground-react/i18n-studio.config'
import { planReactViews } from '../../src/features/setup-wizard/reactViews'
import { mkdtempSync, writeFileSync, mkdirSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { it, expect, afterEach } from 'vitest'
import { selectIntegration } from './index'
import {
  discoverPages,
  resolvePage,
  verifyViewPages,
} from '../../src/features/setup-wizard/viewRoutes'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture(code: string) {
  const root = mkdtempSync(join(tmpdir(), 'react-views-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), '{}')
  writeFileSync(join(root, 'App.tsx'), code)
  return root
}
async function scan(root: string) {
  const selected = selectIntegration({
    frameworks: ['react'],
    bundlers: ['vite'],
    runtimes: ['use-intl'],
    storage: 'json',
    catalog: 'verified-icu',
  })
  if (selected.mode !== 'live') throw Error('Missing React integration')
  const framework = await selected.adapters.framework()
  return framework.scanRoutes(root)
}
it('offers a root view without a router and ignores unrelated Route components', async () => {
  const inventory = await scan(
    fixture("import {Route} from './widgets'; const app=<Route path='/private'/>"),
  )
  expect(discoverPages(inventory).map((p) => p.pattern)).toEqual(['/'])
  expect(inventory.warnings.join(' ')).toMatch(/manual/i)
})
it('reads nested JSX, index and pathless routes with aliases, parameters and splats', async () => {
  const root = fixture(`
 import {Routes,Route as R} from 'react-router-dom'
 throw Error('never execute')
 const app=<Routes><R element={<Layout/>}>
 <R index element={<Home/>}/>
 <R path="teams/:team"><R index element={<Team/>}/><R path={'posts/:id?'}/></R>
 <R path="files/*"/><R path={secret}/></R></Routes>`)
  const inventory = await scan(root)
  const pages = discoverPages(inventory)
  expect(pages.map((p) => p.pattern)).toEqual([
    '/',
    '/files/*',
    '/teams/:team',
    '/teams/:team/posts/:id?',
  ])
  expect(inventory.warnings.join(' ')).toContain('App.tsx')
  expect(JSON.stringify(inventory)).not.toContain('secret')
  const [, files, team, post] = pages
  expect(resolvePage(team!, [])).toBeUndefined()
  expect(resolvePage(post!, ['north', '42'])).toBe('/teams/north/posts/42')
  expect(resolvePage(post!, ['north'])).toBe('/teams/north/posts')
  expect(resolvePage(files!, ['docs/start'])).toBe('/files/docs/start')
  expect(resolvePage(files!, ['../admin'])).toBeUndefined()
  expect(resolvePage(team!, ['%2Fsecret'])).toBeUndefined()
  expect(() => verifyViewPages(inventory, ['/teams/a/posts', '/teams/b/posts/2'])).not.toThrow()
  expect(() => verifyViewPages(inventory, ['/teams/a/posts/2/3'])).toThrow()
})
it('discovers local constant object trees and useRoutes without guessing dynamic branches', async () => {
  const root = fixture(`
 import * as RR from 'react-router'
 const children=[{index:true},{path:'edit'},{path:'/admin/settings'},{path:'/outside'}]
 const routes=[{path:'/admin',children},{path:'search/:q?'},{path:getPath()},...more] as const
 RR.createBrowserRouter(routes)
 function Nested(){return RR.useRoutes([{path:'/search/:q?'},{path:'help'}])}
 const unrelated=[{path:'fake'}]`)
  const inventory = await scan(root)
  expect(discoverPages(inventory).map((p) => p.pattern)).toEqual([
    '/admin',
    '/admin/edit',
    '/admin/settings',
    '/help',
    '/search/:q?',
  ])
  expect(inventory.warnings.length).toBeGreaterThan(0)
})
it('respects exclusions and does not follow links or pretend hash routes are browser paths', async () => {
  const source =
    "import {createBrowserRouter} from 'react-router-dom';createBrowserRouter([{path:'/hidden'}])"
  const root = fixture(
    "import {createHashRouter} from 'react-router-dom';createHashRouter([{path:'secret'}])",
  )
  mkdirSync(join(root, 'legacy'))
  writeFileSync(join(root, 'legacy/Page.js'), source)
  writeFileSync(join(root, 'App.test.ts'), source)
  writeFileSync(join(root, '.i18n-studioignore'), 'legacy')
  symlinkSync(join(root, 'legacy/Page.js'), join(root, 'link.js'))
  const inventory = await scan(root)
  expect(discoverPages(inventory)).toEqual([])
  expect(inventory.warnings.join(' ')).toMatch(/hash/i)
})

it('resolves optional prefixes, ignores shadowed imports and rejects unsafe samples', async () => {
  const inventory = await scan(
    fixture(`
 import {createBrowserRouter as router} from 'react-router-dom'
 function other(router:any){return router([{path:"false-positive"}])}
 router([{path:':locale?/docs/:slug'}, {path:'//invalid.test'}, {path:'../private'}])
 `),
  )
  const pages = discoverPages(inventory)
  expect(pages.map((page) => page.pattern)).toEqual(['/:locale?/docs/:slug'])
  expect(() => verifyViewPages(inventory, ['/docs/shop', '/pl/docs/shop'])).not.toThrow()
  for (const path of ['/docs/..', '/docs/', '//docs/shop', '/docs/%2e', '/docs/a/b'])
    expect(() => verifyViewPages(inventory, [path])).toThrow()
})

it('preserves manual labels, order and query strings and merges only resolved suggestions', async () => {
  const inventory = await scan(
    fixture(`import {createBrowserRouter} from 'react-router'
 createBrowserRouter([{path:'/cart'},{path:'/products/:id'},{path:'/new-arrivals'},{path:'/user/:name'}])`),
  )
  const manual = [
    { name: 'My cart', path: '/cart' },
    { name: 'Empty cart', path: '/cart?cart=empty' },
    { name: 'Special', path: '/products/42' },
  ]
  expect(planReactViews(inventory, manual, { '/products/:id': ['42'] })).toEqual([
    ...manual,
    { name: 'New arrivals', path: '/new-arrivals' },
  ])
  expect(planReactViews(inventory, [], { '/products/:id': ['42'] })).toContainEqual({
    name: 'Products / 42',
    path: '/products/42',
  })
  expect(() => planReactViews(inventory, [], { '/products/:id': ['../admin'] })).toThrow()
  expect(() => planReactViews(inventory, [{ name: 'Outside', path: '//outside.test' }])).toThrow()
})
it('keeps router-free manual views instead of appending a synthetic root', async () => {
  const inventory = await scan(fixture('export default function App(){return <h1>Home</h1>}'))
  const views = [
    { name: 'Shop', path: '/shop' },
    { name: 'Product', path: '/shop/duna' },
  ]
  expect(planReactViews(inventory, views)).toEqual(views)
  expect(planReactViews(inventory, [])).toEqual([{ name: 'Home', path: '/' }])
})
it('skips non-browser declarations and warns about cycles and unresolved route lists', async () => {
  const root = fixture(`import {createBrowserRouter} from 'react-router'
 const tree=[{path:'loop',children:tree}]
 createBrowserRouter(tree)
 createBrowserRouter(imported)`)
  const inventory = await scan(root)
  expect(inventory.reactPatterns).toEqual(['/loop'])
  expect(inventory.warnings.length).toBeGreaterThan(0)
})

it('mounts browser routes under literal basenames and keeps absolute children relative to the router', async () => {
  const inventory = await scan(
    fixture(`
 import {BrowserRouter,Routes,Route,createBrowserRouter,createRoutesFromElements} from 'react-router-dom'
 const ui=<BrowserRouter basename="/store/"><Routes><Route path="/"><Route path="/sale" /></Route></Routes></BrowserRouter>
 const docs=createBrowserRouter([{path:'/intro'}],{basename:'/docs'})
 const other=createBrowserRouter(createRoutesFromElements(<Route path="/tips"/>),{basename:'/help'})
 createBrowserRouter([{path:'/unknown'}],{basename:resolveBase()})
 `),
  )
  expect(inventory.reactPatterns).toEqual(['/docs/intro', '/help/tips', '/store', '/store/sale'])
  expect(inventory.warnings.join(' ')).toMatch(/basename/)
})
it('flags stale sample choices rather than silently dropping them', async () => {
  const inventory = await scan(
    fixture("import {useRoutes} from 'react-router'; useRoutes([{path:'cart'}])"),
  )
  expect(() => planReactViews(inventory, [], { '/old/:slug': ['a'] })).toThrow(/route/i)
})
it('exposes view discovery as a capability and supports cancelled scans', async () => {
  const selected = selectIntegration({
    frameworks: ['react'],
    bundlers: ['vite'],
    runtimes: ['use-intl'],
    storage: 'json',
    catalog: 'verified-icu',
  })
  expect(selected.capabilities).toContain('views')
  if (selected.mode !== 'live') throw Error('Missing React integration')
  const adapter = await selected.adapters.framework()
  const controller = new AbortController()
  controller.abort()
  await expect(adapter.scanRoutes(fixture(''), controller.signal)).rejects.toMatchObject({
    name: 'AbortError',
  })
})

it('preserves the four real shop views when no router declarations are present', async () => {
  const root = join(process.cwd(), 'apps/playground-react')
  const inventory = await scan(root)
  const manual = shop.views
  expect(planReactViews(inventory, manual)).toEqual(manual)
})
it('reports when routes and a basename are separated across modules', async () => {
  const root = fixture(
    "import {BrowserRouter} from 'react-router-dom';const app=<BrowserRouter basename='/store'><Pages/></BrowserRouter>",
  )
  writeFileSync(
    join(root, 'Pages.js'),
    "import {Routes,Route} from 'react-router-dom'; const page=<Routes><Route path='about'/></Routes>",
  )
  const inventory = await scan(root)
  expect(inventory.warnings.join(' ')).toContain('basename')
  expect(inventory.files).toContain('Pages.js')
})
