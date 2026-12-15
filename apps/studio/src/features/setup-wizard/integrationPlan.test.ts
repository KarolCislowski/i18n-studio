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
  for (const strategy of ['profile', 'url'] as const)
    expect(integrationPlan(report, { ...policy, strategy })).toMatchObject({
      files: [],
      command: null,
    })
})
