import { afterEach, expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, symlinkSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { analyzeProject } from '../../../server/setup/analyze'
import { integrationPlan } from './integrationPlan'

const policy = { strategy: 'browser', locales: ['en', 'pl', 'sv-SE'], defaultLocale: 'pl' } as const
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'fika-'))
  roots.push(root)
  mkdirSync(join(root, 'src/app'), { recursive: true })
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      name: 'fika',
      dependencies: { next: '^16', react: '19' },
      packageManager: 'yarn@4.0.0',
    }),
  )
  writeFileSync(join(root, 'tsconfig.json'), '{}')
  writeFileSync(
    join(root, 'src/app/layout.tsx'),
    'export default function Layout(){ return <html><body>Fika</body></html> }',
  )
  return root
}
it('plans a browser integration with explicit imports and no Studio runtime', () => {
  const plan = integrationPlan(analyzeProject(fixture()), policy)
  expect(plan.command).toBe('yarn add next-intl@^4')
  expect(plan.files.map((file) => file.path)).toEqual([
    'next.config.ts',
    'src/shared/i18n/request.ts',
    'src/shared/i18n/resolveLanguage.ts',
    'src/shared/i18n/en.json',
    'src/shared/i18n/pl.json',
    'src/shared/i18n/sv-SE.json',
    'src/app/layout.tsx',
  ])
  expect(plan.files[0]?.content).toContain('./src/shared/i18n/request.ts')
  expect(plan.files[1]?.content).toContain("import('./sv-SE.json')")
  expect(plan.files[1]?.content).toContain('"defaultLocale": "pl"')
  expect(plan.files.at(-1)?.action).toBe('Review')
  expect(JSON.stringify(plan.files)).not.toContain('i18n-studio')
})
it('keeps existing wrappers and uses configuration only when next-intl is installed', () => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.mjs'), 'throw Error("never execute")')
  const plan = integrationPlan(
    { ...analyzeProject(root), intl: '4.1.0', libraries: ['next-intl'] },
    policy,
  )
  expect(plan.command).toBeNull()
  expect(plan.files[0]).toMatchObject({ action: 'Review', path: 'next.config.mjs' })
})
it('does not propose files through a symlink or over an existing directory', () => {
  const root = fixture()
  symlinkSync(root, join(root, 'src/shared'), 'dir')
  expect(integrationPlan(analyzeProject(root), policy).files).toEqual([])
})
it('withholds incompatible recipes and installation commands', () => {
  const report = analyzeProject(fixture())
  for (const project of [
    { ...report, next: '15' },
    { ...report, libraries: ['react-intl'] },
    { ...report, integration: { ...report.integration, staticExport: true } },
  ]) {
    expect(integrationPlan(project, policy)).toMatchObject({ files: [], command: null })
  }
  expect(integrationPlan(report, { ...policy, strategy: 'url' })).toMatchObject({
    files: [],
    command: null,
  })
})

it.each([
  ['npm@11.2.0', 'package-lock.json', 'npm install'],
  ['pnpm@10.1.0', 'pnpm-lock.yaml', 'pnpm add'],
  ['yarn@1.22.22', 'yarn.lock', 'yarn add'],
  ['yarn@4.1.1', 'yarn.lock', 'yarn add'],
  ['bun@1.2.1', 'bun.lock', 'bun add'],
])('previews the runtime dependency and lockfile for %s', (packageManager, lock, command) => {
  const root = fixture()
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ packageManager, dependencies: { next: '16' } }),
  )
  const fresh = integrationPlan(analyzeProject(root), policy)
  expect(fresh.command).toBe(command + ' next-intl@^4')
  expect(fresh.dependency).toMatchObject({
    action: 'Add',
    version: '^4',
    lockfiles: [{ path: lock, action: 'Create', scope: 'App' }],
  })
  writeFileSync(join(root, lock), 'private dependency data')
  const existing = integrationPlan(analyzeProject(root), policy)
  expect(existing.dependency).toMatchObject({
    lockfiles: [{ path: lock, action: 'Update', scope: 'App' }],
  })
  expect(JSON.stringify(existing)).not.toContain('private dependency data')
})
it('flags conflicting evidence and never recommends a second lockfile', () => {
  const root = fixture()
  writeFileSync(join(root, 'package-lock.json'), '{}')
  const preview = integrationPlan(analyzeProject(root), policy)
  expect(preview.command).toBeNull()
  expect(preview.dependency).toMatchObject({
    lockfiles: [{ path: 'package-lock.json', action: 'Review' }],
  })
  expect(preview.notes.join(' ')).toContain('conflict')
})
it('preserves the version when moving next-intl out of devDependencies', () => {
  const root = fixture()
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ dependencies: { next: '16' }, devDependencies: { 'next-intl': '~4.3.2' } }),
  )
  expect(integrationPlan(analyzeProject(root), policy)).toMatchObject({
    command: null,
    dependency: { action: 'Move', version: '~4.3.2' },
  })
})
it('offers a manual command for a workspace member without automatic installation', () => {
  const root = fixture()
  writeFileSync(join(root, 'yarn.lock'), '')
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ workspaces: ['apps/*'], packageManager: 'yarn@4.18.0' }),
  )
  const app = join(root, 'apps/store')
  mkdirSync(join(app, 'app'), { recursive: true })
  writeFileSync(join(app, 'package.json'), JSON.stringify({ dependencies: { next: '16' } }))
  writeFileSync(join(app, 'tsconfig.json'), '{}')
  const result = integrationPlan(analyzeProject(app), policy)
  expect(result.command).toBe('yarn add next-intl@^4')
  expect(result.dependency?.canInstall).toBe(false)
  expect(result.dependency).toMatchObject({
    lockfiles: [{ path: 'yarn.lock', scope: 'Workspace', action: 'Review' }],
  })
  expect(result.notes.join(' ')).toContain('workspace')
})

it('avoids a command when another lockfile is linked into the project', () => {
  const root = fixture()
  symlinkSync(join(root, 'tsconfig.json'), join(root, 'yarn.lock'))
  const plan = integrationPlan(analyzeProject(root), policy)
  expect(plan.command).toBeNull()
  expect(plan.notes.join(' ')).toContain('lockfile')
})

it('generates a server profile adapter only for the profile strategy', () => {
  const project = analyzeProject(fixture())
  const preview = integrationPlan(project, { ...policy, strategy: 'profile' })
  const adapter = preview.files.find((file) => file.path === 'src/shared/i18n/getProfileLocale.ts')
  expect(adapter?.action).toBe('Create')
  expect(adapter?.content).toContain('return null')
  const request = preview.files.find((file) => file.path.endsWith('/request.ts'))?.content
  expect(request).toContain("import { getProfileLocale } from './getProfileLocale'")
  expect(request).toContain('await getProfileLocale()')
  expect(request).toContain('"strategy": "profile"')
  expect(request).toContain('NEXT_LOCALE')
  expect(request).toContain('accept-language')
  expect(preview.command).toBe('yarn add next-intl@^4')
  expect(JSON.stringify(integrationPlan(project, policy))).not.toContain('getProfileLocale')
})

it('explains manual steps with locations without disclosing custom source', () => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.ts'), '// sensitive\nexport default privateWrapper({})')
  writeFileSync(
    join(root, 'src/app/layout.tsx'),
    "'use client'\nexport default function Layout(){return null}",
  )
  const plan = integrationPlan(analyzeProject(root), policy)
  expect(plan.notes.join(' ')).toContain('next.config.ts:2')
  expect(plan.notes.join(' ')).toContain('src/app/layout.tsx:1')
  expect(plan.notes.join(' ')).toContain('client')
  expect(JSON.stringify(plan)).not.toMatch(/sensitive|privateWrapper/)
})
