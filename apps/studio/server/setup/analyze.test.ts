import { afterEach, expect, it } from 'vitest'
import { mkdirSync, mkdtempSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { analyzeProject } from './analyze'

const roots: string[] = []
function fixture(manifest: unknown) {
  const root = mkdtempSync(join(tmpdir(), 'wizard-'))
  roots.push(root)
  writeFileSync(join(root, 'package.json'), JSON.stringify(manifest))
  return root
}
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})

it('reports declared versions, router and package manager without running project code', () => {
  const root = fixture({
    name: 'north',
    packageManager: 'yarn@4.0.0',
    dependencies: { next: '^16.2.0', react: '19.0.0', 'next-intl': '4', privateToken: 'hidden' },
  })
  mkdirSync(join(root, 'src/app'), { recursive: true })
  for (const file of [
    'package-lock.json',
    'next.config.ts',
    'tsconfig.json',
    'src/proxy.ts',
    'i18n-studio.config.ts',
    '.pnp.cjs',
  ])
    writeFileSync(join(root, file), 'throw new Error("never import")')
  const result = analyzeProject(root)
  expect(result).toMatchObject({
    name: 'north',
    next: '^16.2.0',
    react: '19.0.0',
    manager: 'Yarn',
    router: 'App Router',
    directories: ['src/app'],
    typescript: true,
    studio: true,
    libraries: ['next-intl'],
    routingFiles: ['src/proxy.ts'],
    pnp: true,
  })
  expect(JSON.stringify(result)).not.toContain('hidden')
})
it('flags conflicting lockfiles and reports mixed routers', () => {
  const root = fixture({ devDependencies: { next: '16' } })
  for (const dir of ['app', 'pages']) mkdirSync(join(root, dir))
  for (const file of ['yarn.lock', 'pnpm-lock.yaml']) writeFileSync(join(root, file), '')
  expect(analyzeProject(root)).toMatchObject({
    manager: 'Conflicting lockfiles',
    router: 'Mixed routers',
    studio: false,
  })
})
it('reads a workspace package manager and detects an app without i18n', () => {
  const workspace = fixture({ packageManager: 'pnpm@12.0.0', workspaces: ['apps/*'] })
  const root = join(workspace, 'apps/store')
  mkdirSync(join(root, 'app'), { recursive: true })
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { next: '16' } }))
  expect(analyzeProject(root)).toMatchObject({
    manager: 'pnpm',
    libraries: [],
    router: 'App Router',
  })
})
it('explains how to start from a package directory', () => {
  const root = fixture({})
  mkdirSync(join(root, 'child'))
  expect(() => analyzeProject(join(root, 'child'))).toThrow(/package.json/)
})

it('does not disclose private dependency URLs or file paths as version labels', () => {
  const root = fixture({
    dependencies: { next: 'file:/private/repo/next', react: 'https://private.example/react.tgz' },
  })
  expect(JSON.stringify(analyzeProject(root))).not.toContain('private')
})

it('reports integration boundaries without exposing file contents', () => {
  const root = fixture({ workspaces: ['apps/*'], dependencies: { 'next-intl': '^4' } })
  mkdirSync(join(root, 'src/app'), { recursive: true })
  mkdirSync(join(root, 'src/shared/i18n'), { recursive: true })
  writeFileSync(join(root, 'src/app/layout.tsx'), 'secret')
  writeFileSync(
    join(root, 'next.config.mjs'),
    "export default withPlugin({output: 'export', key:'secret'})",
  )
  writeFileSync(join(root, 'tsconfig.json'), '{"compilerOptions":{"paths":{}}}')
  const report = analyzeProject(root)
  expect(report).toMatchObject({
    workspace: true,
    intl: '^4',
    integration: {
      configs: ['next.config.mjs'],
      staticExport: true,
      aliases: true,
      layout: 'src/app/layout.tsx',
      occupied: true,
    },
  })
  expect(JSON.stringify(report)).not.toContain('secret')
})

it('distinguishes a workspace member from a sibling outside its patterns', () => {
  const workspace = fixture({ workspaces: ['apps/*'], packageManager: 'yarn@1.22.22' })
  for (const [path, role] of [
    ['apps/store', 'member'],
    ['other/store', 'unmatched'],
  ] as const) {
    const root = join(workspace, path)
    mkdirSync(root, { recursive: true })
    writeFileSync(join(root, 'package.json'), '{}')
    expect(analyzeProject(root)).toMatchObject({ workspaceRole: role, managerVersion: '1.22.22' })
  }
})

it('offers only typed server language lookups without running or disclosing source', () => {
  const root = fixture({ dependencies: { next: '16' } })
  mkdirSync(join(root, 'src/app'), { recursive: true })
  mkdirSync(join(root, 'src/shared/auth'), { recursive: true })
  const dir = join(root, 'src/shared/auth')
  writeFileSync(
    join(dir, 'session.ts'),
    `
    throw Error('private data')
    export async function getUserLocale(): Promise<string | null> { return null }
    export const readLanguage = (): string | undefined => undefined
    export function setLocale(): string { return 'sv' }
    export function getLocale(id: string): string {return id}
    export function getOtherLocale(): number {return 1}
    // export function getFakeLanguage(): string {return 'sv'}
  `,
  )
  writeFileSync(
    join(dir, 'client.ts'),
    "'use client'; export function getLanguage():string{return 'en'}",
  )
  symlinkSync(join(dir, 'session.ts'), join(dir, 'link.ts'))
  const report = analyzeProject(root)
  expect(report.profileLookups).toMatchObject([
    { path: 'src/shared/auth/session.ts', name: 'getUserLocale', id: expect.any(String) },
    { path: 'src/shared/auth/session.ts', name: 'readLanguage', id: expect.any(String) },
  ])
  expect(JSON.stringify(report)).not.toContain('private data')
})

it('skips ambiguous imports when a JavaScript file shares the TypeScript module name', () => {
  const root = fixture({ dependencies: { next: '16' } })
  mkdirSync(join(root, 'app'))
  writeFileSync(join(root, 'auth.ts'), "export function getLocale():string{return 'en'}")
  writeFileSync(join(root, 'auth.js'), "throw Error('wrong module')")
  expect(analyzeProject(root).profileLookups).toEqual([])
})

it('separates typed profile writers from readers without evaluating server code', () => {
  const root = fixture({ dependencies: { next: '16' } })
  mkdirSync(join(root, 'app'))
  writeFileSync(
    join(root, 'auth.ts'),
    `
    throw Error('private data')
    export async function saveUserLocale(locale:string):Promise<boolean>{return true}
    export const updateLanguage = async (value:string):Promise<boolean> => false
    export function setLocale(id:string,locale:string):Promise<boolean>{throw Error()}
    export function setUserLocale(locale:string):Promise<void>{throw Error()}
    export function saveLanguage(locale?:string):Promise<boolean>{throw Error()}
    export function setLanguage(...locale:string[]):Promise<boolean>{throw Error()}
    export function deleteLanguage(locale:string):Promise<boolean>{throw Error()}
    export function getLanguage():string{return 'en'}
  `,
  )
  writeFileSync(
    join(root, 'user.ts'),
    "'use client'; export async function setLocale(value:string):Promise<boolean>{return true}",
  )
  const report = analyzeProject(root)
  expect(report.profileWriters).toMatchObject([
    { name: 'saveUserLocale', path: 'auth.ts', module: '../../auth', id: expect.any(String) },
    { name: 'updateLanguage', path: 'auth.ts' },
  ])
  expect(report.profileLookups.map((item) => item.name)).toEqual(['getLanguage'])
  expect(JSON.stringify(report)).not.toContain('private data')
})

it('suggests a literal exported base path without evaluating or disclosing the config', () => {
  const root = fixture({})
  const file = join(root, 'next.config.ts')
  writeFileSync(
    file,
    "throw Error('private data'); export default {basePath:'/portal/app',env:{secret:'private data'}}",
  )
  const report = analyzeProject(root)
  expect(report.integration.basePath).toBe('/portal/app')
  expect(JSON.stringify(report)).not.toContain('private data')
  for (const config of [
    "// basePath:'/fake'\nexport default {}",
    'export default {basePath:process.env.BASE}',
    "export default {basePath:'/old',...more}",
    "export default {basePath:'//unsafe'}",
  ]) {
    writeFileSync(file, config)
    expect(analyzeProject(root).integration.basePath).toBeUndefined()
  }
})

it('distinguishes new, existing and incompatible Vite apps without exposing scripts', () => {
  const app = { react: '19', 'react-dom': '19' }
  const report = (dependencies: object) =>
    analyzeProject(
      fixture({
        dependencies: { ...app, ...dependencies },
        devDependencies: { vite: '^8' },
        scripts: { dev: 'vite --secret hidden' },
      }),
    )
  expect(report({})).toMatchObject({
    framework: 'react',
    vite: '^8',
    useIntl: null,
    viteScript: true,
  })
  expect(report({ 'use-intl': '^4' })).toMatchObject({
    framework: 'react',
    useIntl: '^4',
    libraries: ['use-intl'],
  })
  expect(report({ 'react-i18next': '15' }).libraries).toEqual(['react-i18next'])
  expect(report({ next: '16' }).framework).toBe('ambiguous')
  expect(JSON.stringify(report({}))).not.toContain('hidden')
  expect(analyzeProject(fixture({ dependencies: { react: '19' } })).framework).toBe('unknown')
})

it('isolates React detection from a Next workspace root and its sibling apps', () => {
  const root = fixture({ workspaces: ['apps/*'], dependencies: { next: '16' } })
  const app = join(root, 'apps/shop')
  mkdirSync(app, { recursive: true })
  writeFileSync(
    join(app, 'package.json'),
    JSON.stringify({ dependencies: { react: '19', 'react-dom': '19', vite: '8' } }),
  )
  expect(analyzeProject(app)).toMatchObject({
    framework: 'react',
    workspaceRole: 'member',
    next: null,
  })
  expect(analyzeProject(root)).toMatchObject({ framework: 'next', vite: null })
})
