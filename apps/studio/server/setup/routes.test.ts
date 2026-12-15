import { afterEach, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { setupChanges } from './changes'

const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture(paths: string[]) {
  const root = mkdtempSync(join(tmpdir(), 'studio-routes-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), '{"dependencies":{"next":"16"}}')
  for (const path of paths) {
    mkdirSync(dirname(join(root, path)), { recursive: true })
    writeFileSync(join(root, path), 'throw Error("private page source")')
  }
  return root
}

it('inventories pages and handlers on demand without following links or exposing implementation files', () => {
  const root = fixture([
    'src/app/(store)/projects/[id]/page.tsx',
    'src/app/api/cart/route.ts',
    'src/app/_draft/page.jsx',
    'src/app/layout.tsx',
    'src/proxy.ts',
    'src/app/robots.ts',
  ])
  symlinkSync(join(root, 'src/app'), join(root, 'src/app/linked'), 'dir')
  const session = setupChanges(root, join(root, 'state'))
  const revision = session.revision
  const scan = session.routes()
  expect(scan.app).toBe('src/app')
  expect(scan.files).toEqual([
    'src/app/(store)/projects/[id]/page.tsx',
    'src/app/api/cart/route.ts',
  ])
  expect(scan.warnings.join(' ')).toContain('src/proxy.ts')
  expect(scan.warnings.join(' ')).toMatch(/link/i)
  expect(JSON.stringify(scan)).not.toContain('private page source')
  writeFileSync(join(root, 'src/app/page.js'), '')
  expect(session.routes().files).toContain('src/app/page.js')
  expect(session.revision).toBe(revision)
})

it('reports unsupported and mixed routers without treating Pages Router files as App Router pages', () => {
  const root = fixture(['pages/index.tsx'])
  const session = setupChanges(root, join(root, 'state'))
  expect(session.routes().warnings.join(' ')).toContain('App Router')
  mkdirSync(join(root, 'app'))
  writeFileSync(join(root, 'app/page.tsx'), '')
  expect(session.routes().files).toEqual(['app/page.tsx'])
  expect(session.routes().warnings.join(' ')).toContain('Pages Router')
})

it('includes current routing files in the migration plan without evaluating their code', () => {
  const root = fixture(['src/app/page.tsx', 'src/proxy.ts'])
  const session = setupChanges(root, join(root, 'state'))
  expect(session.routes().routingFiles).toEqual(['src/proxy.ts'])
  writeFileSync(join(root, 'middleware.js'), 'throw Error("do not import")')
  expect(session.routes().routingFiles).toEqual(['middleware.js', 'src/proxy.ts'])
})

it('records extensionless public assets without reading file contents or following links', () => {
  const root = fixture([
    'app/shop/[id]/page.tsx',
    'public/shop/special',
    'public/shop/logo.svg',
    'public/.hidden/secret',
  ])
  symlinkSync(join(root, 'public/shop'), join(root, 'public/alias'), 'dir')
  const scan = setupChanges(root, join(root, 'state')).routes()
  expect(scan.publicAssets).toEqual(['/shop/special'])
  expect(JSON.stringify(scan)).not.toContain('private page source')
})
