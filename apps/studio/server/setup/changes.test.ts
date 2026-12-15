import { afterEach, expect, it } from 'vitest'
import {
  mkdtempSync,
  mkdirSync,
  writeFileSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  renameSync,
} from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { analyzeProject } from './analyze'
import { integrationPlan } from '../../src/features/setup-wizard/integrationPlan'
import { setupChanges } from './changes'

const policy = { strategy: 'browser', locales: ['en', 'pl'], defaultLocale: 'pl' } as const
const layout =
  'export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}\n'
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'fika-'))
  roots.push(root)
  mkdirSync(join(root, 'app'))
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ name: 'fika', dependencies: { next: '^16', 'next-intl': '^4' } }),
  )
  writeFileSync(join(root, 'tsconfig.json'), '{}')
  writeFileSync(join(root, 'app/layout.tsx'), layout)
  return root
}
it('previews simple layouts and empty configs, preserving original bytes for undo', () => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.ts'), 'export default {}\r\n')
  const plan = integrationPlan(analyzeProject(root), policy)
  expect(plan.files[0]).toMatchObject({ action: 'Update', before: 'export default {}\r\n' })
  expect(plan.files.at(-1)).toMatchObject({ action: 'Update', before: layout })
  expect(plan.files.at(-1)?.content).toContain('lang={locale}')
  const session = setupChanges(root)
  const before = readdirSync(root, { recursive: true })
  session.apply(policy)
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(plan.files.at(-1)?.content)
  expect(readFileSync(join(root, 'shared/i18n/pl.json'), 'utf8')).toBe('{}\n')
  expect(() => session.apply(policy)).toThrow()
  session.undo()
  expect(readdirSync(root, { recursive: true })).toEqual(before)
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(readFileSync(join(root, 'next.config.ts'), 'utf8')).toBe('export default {}\r\n')
})
it('refuses custom layouts without disclosing their code', () => {
  const root = fixture()
  writeFileSync(join(root, 'app/layout.tsx'), '// private content\n' + layout)
  expect(JSON.stringify(analyzeProject(root))).not.toContain('private content')
  expect(() => setupChanges(root).apply(policy)).toThrow()
})
it('rejects stale inputs before creating any files', () => {
  const root = fixture()
  const session = setupChanges(root)
  writeFileSync(join(root, 'app/layout.tsx'), 'changed')
  expect(() => session.apply(policy)).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
})
it('rejects untrusted locales, strategies and extra file instructions', () => {
  const session = setupChanges(fixture())
  for (const input of [
    { ...policy, locales: ['pl', '../escape'] },
    { ...policy, files: [] },
    { ...policy, strategy: 'url' },
    { ...policy, locales: ['pl', 'PL'] },
    { ...policy, defaultLocale: 'de' },
  ])
    expect(() => session.apply(input)).toThrow()
})
it('leaves all files alone when a translation changed before undo', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  writeFileSync(join(root, 'shared/i18n/pl.json'), 'edited')
  expect(() => session.undo()).toThrow()
  expect(readFileSync(join(root, 'shared/i18n/pl.json'), 'utf8')).toBe('edited')
  expect(readdirSync(root)).toContain('next.config.ts')
})
it('refuses undo through a replaced directory symlink', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  renameSync(join(root, 'shared'), join(root, 'backup'))
  symlinkSync(join(root, 'backup'), join(root, 'shared'), 'dir')
  expect(() => session.undo()).toThrow()
  expect(readdirSync(join(root, 'backup/i18n'))).toContain('pl.json')
})

it('rejects a project directory replaced with a link after preview', () => {
  const root = fixture()
  const session = setupChanges(root)
  renameSync(root, root + '-moved')
  roots.push(root + '-moved')
  symlinkSync(root + '-moved', root, 'dir')
  expect(() => session.apply(policy)).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
})

it('requires a runtime dependency even when a dev dependency allows a preview', () => {
  const root = fixture()
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({ dependencies: { next: '16' }, devDependencies: { 'next-intl': '^4' } }),
  )
  expect(() => setupChanges(root).apply(policy)).toThrow()
})

it('keeps new user files inside generated directories on undo', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  writeFileSync(join(root, 'shared/i18n/extra.json'), '{}')
  session.undo()
  expect(readdirSync(join(root, 'shared/i18n'))).toEqual(['extra.json'])
})
