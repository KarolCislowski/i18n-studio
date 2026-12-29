import { metadataStore } from '../metadata'
import { languageManager } from '../languageManager'
import { afterEach, expect, it } from 'vitest'
import {
  mkdtempSync,
  chmodSync,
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
import { setupChanges as openSession } from './changes'

const policy = { strategy: 'browser', locales: ['en', 'pl'], defaultLocale: 'pl' } as const
const layout =
  'export default function Layout({children}:{children:React.ReactNode}) {return <html lang="en"><body>{children}</body></html>}\n'
const roots: string[] = []
afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true })
})
function stateDirectory(root: string) {
  return root + '-state'
}
function setupChanges(root: string) {
  return openSession(
    root,
    stateDirectory(root),
    undefined,
    join(process.cwd(), 'packages/cli/skills'),
  )
}
function fixture() {
  const root = mkdtempSync(join(tmpdir(), 'fika-'))
  roots.push(root, stateDirectory(root))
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

it('restores a completed setup after restart and removes its recovery record', () => {
  const root = fixture()
  const before = readdirSync(root, { recursive: true })
  setupChanges(root).apply(policy)
  const restarted = setupChanges(root)
  expect(restarted.applied).toBe(true)
  restarted.undo()
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(readdirSync(root, { recursive: true })).toEqual(before)
  expect(setupChanges(root).applied).toBe(false)
})
it('protects edits made between sessions and lets the user keep them', () => {
  const root = fixture()
  setupChanges(root).apply(policy)
  writeFileSync(join(root, 'shared/i18n/pl.json'), 'edited')
  const restarted = setupChanges(root)
  expect(() => restarted.undo()).toThrow()
  expect(setupChanges(root).applied).toBe(true)
  restarted.keep()
  expect(setupChanges(root).applied).toBe(false)
  expect(readFileSync(join(root, 'shared/i18n/pl.json'), 'utf8')).toBe('edited')
})
it('rejects a stale session after undo and a new setup', () => {
  const root = fixture()
  const one = setupChanges(root)
  one.apply(policy)
  const stale = setupChanges(root)
  one.undo()
  one.apply(policy)
  expect(() => stale.keep()).toThrow()
  expect(setupChanges(root).applied).toBe(true)
})

it.each(['applying', 'undoing'])(
  'restores a partially written set during %s without touching unrelated files',
  (phase) => {
    const root = fixture()
    setupChanges(root).apply(policy)
    const dir = stateDirectory(root)
    const record = join(dir, readdirSync(dir)[0]!)
    const journal = JSON.parse(readFileSync(record, 'utf8'))
    writeFileSync(record, JSON.stringify({ ...journal, phase, pid: 0 }))
    writeFileSync(join(root, 'app/layout.tsx'), layout)
    rmSync(join(root, 'shared/i18n/pl.json'))
    const session = setupChanges(root)
    expect(session.interrupted).toBe(true)
    session.undo()
    expect(readdirSync(root)).toEqual(['app', 'package.json', 'tsconfig.json'])
    expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  },
)
it('refuses a deleted catalog after a completed apply', () => {
  const root = fixture()
  setupChanges(root).apply(policy)
  rmSync(join(root, 'shared/i18n/pl.json'))
  expect(() => setupChanges(root).undo()).toThrow()
  expect(readdirSync(root)).toContain('next.config.ts')
})

it('rejects unexpected recovery targets and invalid replacement source', () => {
  const root = fixture()
  setupChanges(root).apply(policy)
  const dir = stateDirectory(root)
  const record = join(dir, readdirSync(dir)[0]!)
  const journal = JSON.parse(readFileSync(record, 'utf8'))
  const change = journal.changes.find((item: { path: string }) => item.path === 'app/layout.tsx')
  change.to = 'unexpected code'
  writeFileSync(record, JSON.stringify(journal))
  expect(() => setupChanges(root)).toThrow()
  change.to = layout
  change.path = '../app/layout.tsx'
  writeFileSync(record, JSON.stringify(journal))
  expect(() => setupChanges(root)).toThrow()
})

it('rescans after a manual install and invalidates the previous review', () => {
  const root = fixture()
  const path = join(root, 'package.json')
  const installed = readFileSync(path, 'utf8')
  writeFileSync(path, '{"dependencies":{"next":"16"}}')
  const wizard = setupChanges(root)
  const revision = wizard.revision
  writeFileSync(path, installed)
  wizard.refresh()
  expect(wizard.revision).not.toBe(revision)
  expect(wizard.report.runtimeIntl).toBe(true)
  wizard.apply(policy)
  expect(() => wizard.refresh()).toThrow()
  wizard.undo()
  expect(readFileSync(path, 'utf8')).toBe(installed)
})

it('checks current dependency metadata and all generated files without writing or running project code', () => {
  const root = fixture()
  const session = setupChanges(root)
  expect(session.verification).toBeNull()
  session.apply(policy)
  expect(session.verification).toMatchObject({ declared: true, installed: false })
  mkdirSync(join(root, 'node_modules/next-intl'), { recursive: true })
  const pkg = join(root, 'node_modules/next-intl/package.json')
  writeFileSync(pkg, JSON.stringify({ name: 'next-intl', version: '4.17.3' }))
  const revision = session.revision
  const checks = session.verification!
  expect(checks.installed).toBe(true)
  expect(checks.files.map((file) => file.path)).toEqual(session.paths)
  expect(checks.files.every((file) => file.status === 'matched')).toBe(true)
  writeFileSync(join(root, 'package.json'), '{"dependencies":{"next":"16"}}')
  writeFileSync(pkg, JSON.stringify({ name: 'next-intl', version: '3.0.0' }))
  const config = join(root, 'next.config.ts')
  writeFileSync(config, 'throw Error("private source")')
  rmSync(join(root, 'shared/i18n/request.ts'))
  writeFileSync(join(root, 'shared/i18n/pl.json'), '{"hello":"Cześć"}')
  writeFileSync(join(root, 'shared/i18n/en.json'), '{')
  const restarted = setupChanges(root)
  expect(restarted.verification).toEqual(session.verification)
  expect(session.verification).toMatchObject({
    declared: false,
    installed: false,
    files: expect.arrayContaining([
      { path: 'next.config.ts', status: 'changed' },
      { path: 'shared/i18n/request.ts', status: 'missing' },
      { path: 'shared/i18n/pl.json', status: 'edited' },
      { path: 'shared/i18n/en.json', status: 'invalid' },
    ]),
  })
  expect(JSON.stringify(session.verification)).not.toMatch(/private source|Cześć/)
  expect(session.revision).toBe(revision)
  expect(readFileSync(config, 'utf8')).toContain('private source')
  expect(() => session.undo()).toThrow()
  session.keep()
  expect(session.verification).toBeNull()
})

it('flags the profile adapter until edited and protects it after a restart', () => {
  const root = fixture()
  const session = setupChanges(root)
  const path = 'shared/i18n/getProfileLocale.ts'
  session.apply({ ...policy, strategy: 'profile' })
  const adapter = readFileSync(join(root, path), 'utf8')
  const restarted = setupChanges(root)
  expect(restarted.verification?.files).toContainEqual({ path, status: 'unconfigured' })
  writeFileSync(join(root, path), 'throw Error("never execute")')
  expect(restarted.verification?.files).toContainEqual({ path, status: 'changed' })
  expect(() => restarted.undo()).toThrow()
  writeFileSync(join(root, path), adapter)
  restarted.undo()
  expect(readdirSync(root)).not.toContain('shared')
})

it('binds only a reviewed profile lookup and never owns the session module', () => {
  const root = fixture()
  mkdirSync(join(root, 'server'))
  const file = join(root, 'server/session.ts')
  const source = "export async function getUserLanguage():Promise<string|null>{ return 'pl' }"
  writeFileSync(file, source)
  const session = setupChanges(root)
  const profile = {
    ...policy,
    strategy: 'profile',
    profileLookup: session.report.profileLookups?.[0]?.id,
  }
  expect(profile.profileLookup).toEqual(expect.any(String))
  expect(() => session.apply({ ...profile, profileLookup: '../other' })).toThrow()
  expect(() => session.apply({ ...profile, strategy: 'browser' })).toThrow()
  writeFileSync(file, source + '\n')
  expect(() => session.apply(profile)).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
  session.refresh()
  expect(() => session.apply(profile)).toThrow()
  session.apply({ ...profile, profileLookup: session.report.profileLookups[0]!.id })
  const path = 'shared/i18n/getProfileLocale.ts'
  const adapter = readFileSync(join(root, path), 'utf8')
  expect(adapter).toContain("import { getUserLanguage as readLocale } from '../../server/session'")
  expect(adapter).toContain('return (await readLocale()) ?? null')
  const recovered = setupChanges(root)
  expect(recovered.verification?.files).toContainEqual({ path, status: 'matched' })
  writeFileSync(file, 'export const other = 1')
  expect(recovered.verification?.files).toContainEqual({ path, status: 'lookupMissing' })
  recovered.undo()
  expect(readFileSync(file, 'utf8')).toBe('export const other = 1')
})

it('recognizes generated catalogs across keep and restart without reapplying or loading code', () => {
  const root = fixture()
  const session = setupChanges(root)
  expect(session.configured).toBeNull()
  session.apply(policy)
  const project = { directory: 'shared/i18n', locales: ['en', 'pl'] }
  expect(session.configured).toEqual(project)
  expect(setupChanges(root).configured).toEqual(project)
  session.undo()
  expect(session.configured).toBeNull()
  session.apply(policy)
  session.keep()
  expect(session.configured).toEqual(project)
  const file = join(root, 'shared/i18n/pl.json')
  writeFileSync(file, '{"title":"Hej"}')
  const restarted = setupChanges(root)
  expect(restarted.configured).toEqual(project)
  expect(() => restarted.apply(policy)).toThrow()
  expect(readFileSync(file, 'utf8')).toBe('{"title":"Hej"}')
  renameSync(file, file + '.old')
  expect(restarted.configured).toBeNull()
  symlinkSync(file + '.old', file)
  expect(restarted.configured).toBeNull()
})

it('rejects a modified request module even if it still contains a policy', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  const file = join(root, 'shared/i18n/request.ts')
  writeFileSync(file, readFileSync(file, 'utf8') + 'throw Error()')
  expect(session.configured).toBeNull()
})

it('requires explicit current profile bindings and checks the save helper across restart and undo', () => {
  const root = fixture()
  const file = join(root, 'auth.ts')
  const reader = 'export function getLocale(): string | null { return null }'
  const source =
    reader +
    "\nexport async function saveLocale(locale:string):Promise<boolean>{throw Error('not during setup')}"
  writeFileSync(file, source)
  const session = setupChanges(root)
  const profile = {
    ...policy,
    strategy: 'profile',
    profileLookup: session.report.profileLookups[0]!.id,
  } as const
  const path = 'shared/i18n/saveProfileLocale.ts'
  expect(integrationPlan(session.report, profile).files.map((f) => f.path)).not.toContain(path)
  const profileWriter = session.report.profileWriters[0]!.id
  const selection = { ...profile, profileWriter }
  const preview = integrationPlan(session.report, selection).files.find((f) => f.path === path)
  expect(preview?.content).toContain("import { saveLocale as writeLocale } from '../../auth'")
  expect(preview?.content).toContain("import 'server-only'")
  expect(() => session.apply({ ...policy, profileWriter })).toThrow()
  expect(() => session.apply({ ...policy, strategy: 'profile', profileWriter })).toThrow()
  expect(() => session.apply({ ...profile, profileWriter: profile.profileLookup })).toThrow()
  expect(() => session.apply({ ...profile, profileWriter: {} })).toThrow()
  writeFileSync(file, source + '\n')
  expect(() => session.apply(selection)).toThrow()
  session.refresh()
  expect(() =>
    session.apply({ ...selection, profileLookup: session.report.profileLookups[0]!.id }),
  ).toThrow()
  session.apply({
    ...profile,
    profileLookup: session.report.profileLookups[0]!.id,
    profileWriter: session.report.profileWriters[0]!.id,
  })
  const adapter = join(root, path)
  expect(readFileSync(adapter, 'utf8')).toBe(preview?.content)
  expect(readFileSync(join(root, 'shared/i18n/request.ts'), 'utf8')).not.toContain(
    'saveProfileLocale',
  )
  const recovered = setupChanges(root)
  expect(recovered.verification?.files).toContainEqual({ path, status: 'matched' })
  writeFileSync(file, reader)
  expect(recovered.verification?.files).toContainEqual({ path, status: 'writerMissing' })
  writeFileSync(adapter, 'edited')
  expect(() => recovered.undo()).toThrow()
  writeFileSync(adapter, preview!.content)
  recovered.undo()
  expect(readdirSync(root)).not.toContain('shared')
  expect(readFileSync(file, 'utf8')).toBe(reader)
})

const routing = { ...policy, strategy: 'url', prefix: 'as-needed' } as const
const pageSource = 'export default function Page(){return <h1>Private title</h1>}\r\n'
function routeFixture() {
  const root = fixture()
  mkdirSync(join(root, 'app/projects/[id]'), { recursive: true })
  writeFileSync(join(root, 'app/projects/[id]/page.tsx'), pageSource)
  writeFileSync(join(root, 'app/page.tsx'), pageSource)
  mkdirSync(join(root, 'app/api'), { recursive: true })
  writeFileSync(join(root, 'app/api/route.ts'), 'export function GET(){return new Response()}')
  return root
}
it('reviews server-owned URL changes and restores every original after restart', () => {
  const root = routeFixture()
  const before = readdirSync(root, { recursive: true }).sort()
  const session = setupChanges(root)
  const review = session.migration(routing)
  expect(review.id).toEqual(expect.any(String))
  expect(JSON.stringify(review)).not.toContain('Private title')
  expect(review.moves).toContainEqual({
    from: 'app/projects/[id]/page.tsx',
    to: 'app/[locale]/projects/[id]/page.tsx',
  })
  expect(readdirSync(root, { recursive: true }).sort()).toEqual(before)
  expect(() => session.apply(routing)).toThrow()
  expect(() => session.apply({ migration: 'bad' })).toThrow()
  expect(() => session.apply({ migration: review.id, files: [] })).toThrow()
  session.apply({ migration: review.id })
  expect(readFileSync(join(root, 'app/[locale]/projects/[id]/page.tsx'), 'utf8')).toBe(pageSource)
  expect(readFileSync(join(root, 'proxy.ts'), 'utf8')).toContain('next-intl/middleware')
  expect(readdirSync(join(root, 'app'))).not.toContain('page.tsx')
  expect(readFileSync(join(root, 'app/api/route.ts'), 'utf8')).toContain('GET')
  const recovered = setupChanges(root)
  expect(recovered.configured).toEqual({ directory: 'shared/i18n', locales: ['en', 'pl'] })
  expect(recovered.verification?.files.every((file) => file.status === 'matched')).toBe(true)
  writeFileSync(join(root, 'app/[locale]/page.tsx'), 'edited')
  expect(() => recovered.undo()).toThrow()
  expect(readdirSync(join(root, 'app'))).not.toContain('page.tsx')
  writeFileSync(join(root, 'app/[locale]/page.tsx'), pageSource)
  recovered.undo()
  expect(readdirSync(root, { recursive: true }).sort()).toEqual(before)
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(readFileSync(join(root, 'app/page.tsx'), 'utf8')).toBe(pageSource)
})
it('refuses stale URL previews and protects an already configured project', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  const { id } = session.migration({ ...routing, prefix: 'always' })
  writeFileSync(join(root, 'app/page.tsx'), pageSource + '\n')
  expect(() => session.apply({ migration: id })).toThrow()
  expect(readdirSync(root)).not.toContain('proxy.ts')
  const current = session.migration(routing)
  session.apply({ migration: current.id })
  session.keep()
  const again = setupChanges(root)
  expect(again.configured).not.toBeNull()
  expect(again.migration(routing).id).toBeUndefined()
  expect(() => again.apply({ migration: current.id })).toThrow()
})
it.each([
  'proxy.ts',
  'app/projects/layout.tsx',
  'app/[locale]/old.ts',
  'app/projects/loading.tsx',
  'middleware.js',
])('keeps %s and offers manual URL migration', (path) => {
  const root = routeFixture()
  mkdirSync(join(root, path, '..'), { recursive: true })
  writeFileSync(join(root, path), 'private code')
  const review = setupChanges(root).migration(routing)
  expect(review.id).toBeUndefined()
  expect(review.reason).toBeTruthy()
  expect(JSON.stringify(review)).not.toContain('private code')
})
it('does not move a page with relative imports or a linked page', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  const page = join(root, 'app/page.tsx')
  writeFileSync(page, "import Item from './Item'\n" + pageSource)
  expect(session.migration(routing).id).toBeUndefined()
  renameSync(page, page + '.old')
  symlinkSync(page + '.old', page)
  expect(session.migration(routing).id).toBeUndefined()
})

it('keeps pages with nonstandard permissions in place', () => {
  const root = routeFixture()
  chmodSync(join(root, 'app/page.tsx'), 0o700)
  expect(setupChanges(root).migration(routing).id).toBeUndefined()
})

it('rejects new routes added after reviewing the URL migration', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  const { id } = session.migration(routing)
  mkdirSync(join(root, 'app/about'))
  writeFileSync(join(root, 'app/about/page.tsx'), pageSource)
  expect(() => session.apply({ migration: id })).toThrow()
  expect(readdirSync(root)).not.toContain('proxy.ts')
})

it('offers page metadata helpers only with an explicit public site domain', () => {
  const session = setupChanges(routeFixture())
  const navigation = (siteDomain?: string) =>
    session
      .migration({ ...routing, basePath: '/store', ...(siteDomain ? { siteDomain } : {}) })
      .files.find((file) => file.path === 'shared/i18n/navigation.ts')?.content
  expect(navigation()).not.toContain('getAlternates')
  const source = navigation('shop.example')
  expect(source).toContain('export function getAlternates')
  expect(source).toContain('https://shop.example/store')
})

it('recognizes the original prefix configuration after an upgrade', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  session.apply({ migration: session.migration({ ...routing, basePath: '/store' }).id })
  const config = join(root, 'next.config.ts')
  writeFileSync(
    config,
    readFileSync(config, 'utf8').replace(
      /export default withNextIntl[^]*$/,
      'export default withNextIntl({"basePath":"/store"})\n',
    ),
  )
  expect(setupChanges(root).configured).toEqual({ directory: 'shared/i18n', locales: ['en', 'pl'] })
})

const mixed = {
  ...policy,
  routeRules: [
    { path: '/projects', scope: 'section', strategy: 'url', switcher: 'url' },
    { path: '/', scope: 'exact', strategy: 'browser', switcher: 'device' },
  ],
}
it('reviews and recovers mixed routes without moving original pages', () => {
  const root = routeFixture()
  const before = readdirSync(root, { recursive: true }).sort()
  const session = setupChanges(root)
  const review = session.migration(mixed)
  expect(review.id).toBeTruthy()
  expect(review.moves).toEqual([])
  expect(review.files.map((file) => file.path)).toEqual(
    expect.arrayContaining([
      'proxy.ts',
      'shared/i18n/LanguageSwitcher.tsx',
      'shared/i18n/request.ts',
      'app/layout.tsx',
    ]),
  )
  expect(readdirSync(root, { recursive: true }).sort()).toEqual(before)
  expect(() => session.apply(mixed)).toThrow()
  session.apply({ migration: review.id })
  const restart = setupChanges(root)
  expect(restart.configured).toEqual({ directory: 'shared/i18n', locales: ['en', 'pl'] })
  expect(readFileSync(join(root, 'app/page.tsx'), 'utf8')).toBe(pageSource)
  expect(restart.migration(mixed).id).toBeUndefined()
  const proxy = join(root, 'proxy.ts')
  const original = readFileSync(proxy)
  writeFileSync(proxy, 'edited')
  expect(() => restart.undo()).toThrow()
  writeFileSync(proxy, original)
  restart.undo()
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(readdirSync(root, { recursive: true }).sort()).toEqual(before)
})
it('rechecks mixed route inventory and reserved destinations after preview', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  const { id } = session.migration(mixed)
  expect(id).toBeTruthy()
  mkdirSync(join(root, 'app/about'))
  writeFileSync(join(root, 'app/about/page.tsx'), pageSource)
  expect(() => session.apply({ migration: id })).toThrow()
  writeFileSync(join(root, 'proxy.ts'), 'keep')
  expect(session.migration(mixed).id).toBeUndefined()
  expect(readFileSync(join(root, 'proxy.ts'), 'utf8')).toBe('keep')
})
it('rejects invalid mixed policies before creating files', () => {
  const session = setupChanges(routeFixture())
  const rule = { path: '/admin', scope: 'section', strategy: 'fixed', locale: 'pl' }
  for (const routeRules of [
    [],
    [rule, rule],
    [{ ...rule, path: '/../a' }],
    [{ ...rule, locale: 'fr' }],
    [{ ...rule, switcher: 'device' }],
    [{ ...rule, source: 'fake' }],
    [{ ...rule, strategy: 'other' }],
    [{ path: '/', scope: 'exact', strategy: 'priority', sources: ['user'] }],
  ]) {
    expect(session.migration({ ...mixed, routeRules }).id).toBeUndefined()
  }
  expect(session.migration({ ...mixed, extra: true }).id).toBeUndefined()
  expect(session.migration({ ...mixed, strategy: 'url', prefix: 'domain' }).id).toBeUndefined()
})

it('binds selected profile functions for a profile section with a browser default', () => {
  const root = routeFixture()
  writeFileSync(
    join(root, 'auth.ts'),
    "export function getLocale(): string | null { return null }\nexport async function saveLocale(locale:string):Promise<boolean>{throw Error('not during setup')}",
  )
  const session = setupChanges(root)
  const settings = {
    ...policy,
    routeRules: [
      { path: '/projects', scope: 'section', strategy: 'profile', switcher: 'adaptive' },
    ],
    profileLookup: session.report.profileLookups[0]?.id,
    profileWriter: session.report.profileWriters[0]?.id,
  }
  expect(settings.profileWriter).toBeTruthy()
  const review = session.migration(settings)
  expect(review.id).toBeTruthy()
  expect(review.files.find((file) => file.path.endsWith('/routeContext.ts'))?.content).toContain(
    'saveProfileLocale(locale)',
  )
  expect(session.migration({ ...settings, profileWriter: 'unknown' }).id).toBeUndefined()
})

it('connects the profile adapter for route rules and disables unavailable writes', () => {
  const review = setupChanges(routeFixture()).migration({
    ...policy,
    routeRules: [{ path: '/', scope: 'exact', strategy: 'profile', switcher: 'adaptive' }],
  })
  const context = review.files.find((file) => file.path.endsWith('/routeContext.ts'))?.content
  expect(context).toContain('await getProfileLocale()')
  expect(context).toContain('= undefined')
  expect(
    review.files.find((file) => file.path.endsWith('/LanguageSwitcher.tsx'))?.content,
  ).toContain('Profile updates are unavailable.')
})

it.each([policy, { ...policy, strategy: 'profile' }, routing, mixed])(
  'creates and recovers feature catalogs for %j',
  (base) => {
    const root = routeFixture()
    const before = readdirSync(root, { recursive: true }).sort()
    const session = setupChanges(root)
    const settings = { ...base, features: ['cart', 'account'] }
    if ('routeRules' in settings || settings.strategy === 'url') {
      const review = session.migration(settings)
      expect(review.id).toBeTruthy()
      session.apply({ migration: review.id })
    } else session.apply(settings)
    const request = readFileSync(join(root, 'shared/i18n/request.ts'), 'utf8')
    expect(request).toContain("import('../../features/cart/i18n/pl.json')")
    expect(readFileSync(join(root, 'features/account/i18n/en.json'), 'utf8')).toBe('{}\n')
    const recovered = setupChanges(root)
    expect(recovered.configured).toEqual({
      directory: 'shared/i18n',
      locales: ['en', 'pl'],
      featureCatalogs: { cart: 'features/cart/i18n', account: 'features/account/i18n' },
    })
    recovered.undo()
    expect(readdirSync(root, { recursive: true }).sort()).toEqual(before)
  },
)
it('rejects invalid names, path collisions and existing feature files before writing', () => {
  const root = fixture()
  mkdirSync(join(root, 'features/cart/i18n'), { recursive: true })
  writeFileSync(join(root, 'features/cart/i18n/pl.json'), '{}')
  const session = setupChanges(root)
  for (const features of [
    ['cart'],
    ['../app'],
    ['a.b'],
    ['a', 'A'],
    ['con'],
    ['prototype'],
    ['constructor'],
    [],
    [1],
    'shop',
  ]) {
    expect(() => session.apply({ ...policy, features })).toThrow()
  }
  expect(readdirSync(root)).not.toContain('shared')
})

it('scans visible copy on demand without executing modules or following links', async () => {
  const root = fixture()
  const source = `throw Error('should not execute')
 const status='Approved'
 toast.success("Order saved")
 z.string().min(2,"Too short")
 const view=<><h1>Order saved</h1><p>Hello {name}</p><p>{count} items</p>
 <p>Read <b>terms</b></p><img alt="Your order" src="/avatar" />
 <pre><span>Private text</span></pre><a href="/page">https://example.com</a>
 <div translate="no"><input placeholder="Skip me"/></div><span>USD 123</span>
 <Box id="raw" className="red">SKU_234</Box><p>{t('title')}</p></>`
  writeFileSync(join(root, 'app/page.tsx'), source)
  for (const dir of ['.cache', 'node_modules', 'dist', 'coverage']) {
    mkdirSync(join(root, dir))
    writeFileSync(join(root, dir, 'ignored.jsx'), '<p>Ignored</p>')
  }
  symlinkSync(join(root, 'app/page.tsx'), join(root, 'link.tsx'))
  writeFileSync(join(root, 'app/large.tsx'), ' '.repeat(300000))
  const result = await setupChanges(root).scan()
  expect(result.skipped).toBe(1)
  expect(result.items.map((item) => [item.kind, item.text])).toEqual([
    ['Notification', 'Order saved'],
    ['Validation', 'Too short'],
    ['JSX', 'Order saved'],
    ['Interpolation', 'Hello {…}'],
    ['Plural', '{…} items'],
    ['Rich text', 'Read terms'],
    ['Attribute', 'Your order'],
  ])
  expect(result.items[2]).toMatchObject({ path: 'app/page.tsx', line: 5 })
  expect(JSON.stringify(result)).not.toContain('should not execute')
  expect(readFileSync(join(root, 'app/page.tsx'), 'utf8')).toBe(source)
})

it('reviews one scanned occurrence, detects stale changes and reuses an exact feature translation', async () => {
  const root = fixture()
  const file = join(root, 'app/page.tsx')
  const source =
    "import { useTranslations } from 'next-intl'\nexport function Page(){const t=useTranslations('cart');return <><b>Pay</b><button>Pay</button><input placeholder='Email'/></>}"
  writeFileSync(file, source)
  const session = setupChanges(root)
  session.apply({ ...policy, features: ['cart'] })
  await expect(session.scan()).rejects.toThrow()
  session.keep()
  const result = await session.scan()
  const input = {
    id: result.items[0]!.id,
    locale: 'en',
    key: 'cart.pay',
    values: { en: 'Pay', pl: 'Zapłać' },
  }
  expect(() => session.reviewCopy({ ...input, id: 'other' })).toThrow()
  expect(() => session.reviewCopy({ ...input, id: result.items[2]!.id })).toThrow()
  expect(() => session.reviewCopy({ ...input, key: 'checkout.pay' })).toThrow()
  expect(() => session.reviewCopy({ ...input, values: { en: 'Wrong', pl: 'Zapłać' } })).toThrow()
  expect(() => session.reviewCopy({ ...input, values: { en: 'Pay', pl: '{price}' } })).toThrow()
  const first = session.reviewCopy(input)
  expect(await session.fileReview({ token: first.token, action: 'paths' })).toContain(
    'features/cart/i18n/pl.json',
  )
  expect(first.after).toBe("<b>{t('pay')}</b>")
  expect(readFileSync(file, 'utf8')).toBe(source)
  expect(() => session.applyCopy({ token: 'forged' })).toThrow()
  const stale = session.reviewCopy(input)
  writeFileSync(file, source + ' ')
  expect(() => session.applyCopy({ token: stale.token })).toThrow()
  const pl = join(root, 'features/cart/i18n/pl.json')
  expect(readFileSync(pl, 'utf8')).toBe('{}\n')
  writeFileSync(file, source)
  const changed = session.reviewCopy(input)
  writeFileSync(pl, '{"other":"Inne"}')
  expect(() => session.applyCopy({ token: changed.token })).toThrow()
  expect(readFileSync(file, 'utf8')).toBe(source)
  const plan = session.reviewCopy(input)
  expect(await session.fileReview({ action: 'history' })).toEqual([])
  session.applyCopy({ token: plan.token })
  expect(await session.fileReview({ action: 'history' })).toMatchObject([{ count: 3 }])
  expect(() => session.applyCopy({ token: plan.token })).toThrow()
  expect(readFileSync(file, 'utf8')).toContain('<button>Pay</button>')
  const next = await session.scan()
  expect(next.items[0]?.matches.en).toEqual(['cart.pay'])
  const reuse = session.reviewCopy({
    id: next.items[0]!.id,
    locale: 'en',
    key: 'cart.pay',
    reuse: true,
  })
  expect(reuse.values).toEqual({ en: 'Pay', pl: 'Zapłać' })
  session.applyCopy({ token: reuse.token })
  expect(readFileSync(file, 'utf8')).toContain("<button>{t('pay')}</button>")
  expect(JSON.parse(readFileSync(pl, 'utf8'))).toEqual({ other: 'Inne', pay: 'Zapłać' })
})

it('keeps templates and text without translators manual and suggests only local namespaces', async () => {
  const root = fixture()
  writeFileSync(
    join(root, 'app/page.tsx'),
    [
      "import {useTranslations as translate} from 'next-intl'",
      "export function Panel(){const t=translate('cart');return <div><h1>Pay</h1><p>{`Hi ${user.name}`}</p><p>{`${count} messages`}</p></div>}",
      'export function Banner(){return <b>News</b>}',
    ].join('\n'),
  )
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const { items } = await session.scan()
  expect(items.map((i) => [i.text, i.kind, i.namespaces])).toEqual([
    ['Pay', 'JSX', ['cart']],
    ['Hi {…}', 'Interpolation', []],
    ['{…} messages', 'Plural', []],
    ['News', 'JSX', []],
  ])
})

it('returns all matches when a file contains more than a thousand labels', async () => {
  const root = fixture()
  writeFileSync(join(root, 'app/many.tsx'), '<>' + '<p>Copy</p>'.repeat(1001) + '</>')
  const result = await setupChanges(root).scan()
  expect(result.limited).toBe(false)
  expect(result.items).toHaveLength(1001)
  expect(new Set(result.items.map((item) => item.id)).size).toBe(1001)
})

it('filters exact matches by translator scope before limiting suggestions', async () => {
  const root = fixture()
  writeFileSync(
    join(root, 'app/page.tsx'),
    "import {useTranslations} from 'next-intl'; export function Page(){const t=useTranslations('shop');return <b>Pay</b>}",
  )
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  for (const locale of ['en', 'pl']) {
    const value = locale === 'en' ? 'Pay' : 'Zapłać'
    writeFileSync(
      join(root, 'shared/i18n', locale + '.json'),
      JSON.stringify({ a: value, b: value, c: value, d: value, e: value, shop: { pay: value } }),
    )
  }
  expect((await session.scan()).items[0]?.matches.en).toEqual(['shop.pay'])
})

it.each(['app', 'pages', 'mixed'])(
  'connects existing JSON explicitly without running or changing a %s project',
  (router) => {
    const root = fixture()
    if (router === 'pages') renameSync(join(root, 'app'), join(root, 'pages'))
    if (router === 'mixed') mkdirSync(join(root, 'pages'))
    writeFileSync(join(root, 'i18n-studio.config.ts'), "throw Error('Do not execute')")
    const dir = join(root, 'messages')
    mkdirSync(dir)
    writeFileSync(join(dir, 'en.json'), '{"title":"Title"}')
    writeFileSync(join(dir, 'pl.json'), '{"title":"Tytuł"}')
    const before = readdirSync(root, { recursive: true })
    const session = setupChanges(root)
    expect(session.editor).toBeNull()
    const result = session.existing()
    expect(result.catalogs).toEqual([{ directory: 'messages', locales: ['en', 'pl'] }])
    expect(() => session.connect({ directory: '../messages', locales: ['en'] })).toThrow()
    session.connect(result.catalogs[0])
    expect(session.editor).toEqual(result.catalogs[0])
    expect(session.configured).toBeNull()
    expect(setupChanges(root).editor).toBeNull()
    expect(readdirSync(root, { recursive: true })).toEqual(before)
    writeFileSync(join(dir, 'sv.json'), '{}')
    expect(session.editor).toBeNull()
    expect(() => session.connect(result.catalogs[0])).toThrow()
  },
)
it('skips linked and incompatible existing catalogs', () => {
  const root = fixture()
  mkdirSync(join(root, 'messages'))
  writeFileSync(join(root, 'messages/en.json'), '{"title":5}')
  symlinkSync(join(root, 'messages'), join(root, 'locales'))
  mkdirSync(join(root, 'translations'))
  symlinkSync(join(root, 'package.json'), join(root, 'translations/pl.json'))
  const session = setupChanges(root)
  expect(session.existing().catalogs).toEqual([])
  expect(() => session.connect({ directory: 'messages', locales: ['en'] })).toThrow()
})

it.each([policy, { ...policy, strategy: 'profile' }, routing, mixed])(
  'reconfigures a kept default locale and restores the original installation for %j',
  (base) => {
    const root = routeFixture()
    const session = setupChanges(root)
    if ('routeRules' in base || base.strategy === 'url')
      session.apply({ migration: session.migration(base).id })
    else session.apply(base)
    session.keep()
    const en = join(root, 'shared/i18n/en.json')
    writeFileSync(en, '{"title":"Leave alone"}')
    const files = [
      'request.ts',
      ...('routeRules' in base
        ? ['routePolicy.ts']
        : base.strategy === 'url'
          ? ['routing.ts']
          : []),
    ]
    const snapshot = () =>
      files.map((name) => readFileSync(join(root, 'shared/i18n', name), 'utf8'))
    const before = snapshot()
    expect(session.existing().installation?.defaultLocale).toBe('pl')
    const result = session.maintenance({ defaultLocale: 'en', add: [] })
    expect(result.files.length).toBeGreaterThan(0)
    expect(JSON.stringify(result)).not.toContain('Leave alone')
    expect(snapshot()).toEqual(before)
    expect(() => session.apply({ maintenance: 'forged' })).toThrow()
    session.apply({ maintenance: result.id })
    expect(snapshot()).not.toEqual(before)
    const restart = setupChanges(root)
    expect(restart.configured?.locales).toEqual(['en', 'pl'])
    restart.undo()
    expect(snapshot()).toEqual(before)
    expect(readFileSync(en, 'utf8')).toBe('{"title":"Leave alone"}')
  },
)

it('repairs missing feature catalogs and the resolver, adds a language and protects later edits', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply({ ...policy, features: ['cart'] })
  session.keep()
  const missing = ['features/cart/i18n/pl.json', 'shared/i18n/resolveLanguage.ts']
  for (const name of missing) rmSync(join(root, name))
  expect(session.existing().installation?.missing.sort()).toEqual(missing)
  const input = { defaultLocale: 'sv', add: ['sv'] }
  const plan = session.maintenance(input)
  expect(plan.files.map((file) => file.path)).toEqual(
    expect.arrayContaining([...missing, 'shared/i18n/sv.json', 'features/cart/i18n/sv.json']),
  )
  const file = join(root, missing[0]!)
  writeFileSync(file, '{"edited":"Zmieniono"}')
  expect(() => session.apply({ maintenance: plan.id })).toThrow()
  expect(readdirSync(join(root, 'shared/i18n'))).not.toContain('sv.json')
  const next = session.maintenance(input)
  session.apply({ maintenance: next.id })
  expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl', 'sv'])
  expect(readFileSync(file, 'utf8')).toContain('Zmieniono')
  writeFileSync(join(root, 'features/cart/i18n/sv.json'), '{"title":"Korg"}')
  expect(() => setupChanges(root).undo()).toThrow()
  expect(readFileSync(join(root, 'shared/i18n/request.ts'), 'utf8')).toContain('sv.json')
})

it('refuses arbitrary paths, duplicate languages, occupied files, edited templates and pending changes', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  const input = { defaultLocale: 'en', add: ['sv'] }
  expect(() => session.maintenance(input)).toThrow()
  session.keep()
  for (const add of [['../sv'], ['en'], ['sv', 'sv']])
    expect(() => session.maintenance({ ...input, add })).toThrow()
  expect(() => session.maintenance({ ...input, path: 'x' })).toThrow()
  writeFileSync(join(root, 'shared/i18n/sv.json'), '{}')
  expect(() => session.maintenance(input)).toThrow()
  const request = join(root, 'shared/i18n/request.ts')
  writeFileSync(request, readFileSync(request, 'utf8') + '// custom')
  expect(session.existing().installation).toBeNull()
  expect(() => session.maintenance({ defaultLocale: 'en', add: [] })).toThrow()
})

it('rejects directories with metadata masquerading as language files and incompatible message formats', () => {
  const root = fixture()
  for (const [directory, file, data] of [
    ['messages', 'metadata.json', '{"title":"Project"}'],
    ['locales', 'en.json', '{"title":"Hello {{name}}"}'],
    ['translations', 'de.json', '{"cart.title":"Titel"}'],
  ] as const) {
    mkdirSync(join(root, directory))
    writeFileSync(join(root, directory, file), data)
  }
  expect(setupChanges(root).existing().catalogs).toEqual([])
})

it('repairs missing prefix routing, rejects new URL languages and refuses modified routing modules', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  session.apply({ migration: session.migration(routing).id })
  session.keep()
  const file = join(root, 'shared/i18n/routing.ts')
  const source = readFileSync(file, 'utf8')
  rmSync(file)
  const input = { defaultLocale: 'pl', add: [] }
  expect(() => session.maintenance({ ...input, add: ['sv'] })).toThrow()
  session.apply({ maintenance: session.maintenance(input).id })
  expect(readFileSync(file, 'utf8')).toBe(source)
  setupChanges(root).undo()
  writeFileSync(file, source + '// customized')
  expect(() => setupChanges(root).maintenance({ ...input, defaultLocale: 'en' })).toThrow()
})

it('refuses tampered maintenance recovery code and stale settings', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const input = { defaultLocale: 'en', add: [] }
  const request = join(root, 'shared/i18n/request.ts')
  const original = readFileSync(request, 'utf8')
  const preview = session.maintenance(input)
  writeFileSync(request, original + '// edited')
  expect(() => session.apply({ maintenance: preview.id })).toThrow()
  writeFileSync(request, original)
  session.apply({ maintenance: session.maintenance(input).id })
  const dir = stateDirectory(root)
  const path = join(dir, readdirSync(dir)[0]!)
  const journal = JSON.parse(readFileSync(path, 'utf8'))
  journal.changes[0].to += '// injected'
  writeFileSync(path, JSON.stringify(journal))
  expect(() => setupChanges(root)).toThrow(/recovery/)
})

it('shares reversible exclusions with the loader and keeps identical labels independent', async () => {
  const root = fixture()
  const path = 'app/page.tsx'
  const file = join(root, path)
  const source =
    'export function View(){return <><b>Brand</b><b>Brand</b><input placeholder="Name"/></>}'
  writeFileSync(file, source)
  const session = setupChanges(root)
  const report = await session.scan()
  const { default: instrument } = await import('../../../../packages/cli/src/loader')
  const markup = instrument.call({ resourcePath: file, getOptions: () => ({ root }) }, source)
  const marker = JSON.parse(JSON.parse(markup.match(/data-i18n-static=\{(.*?)\}>/)![1]!))
  expect(marker.occurrence).toMatch(/^[a-f0-9]{64}$/)
  session.excludeCopy({ id: report.items[1]!.id, excluded: true })
  expect(readFileSync(file, 'utf8')).toBe(source)
  expect(readFileSync(join(root, 'i18n-studio.metadata.json'), 'utf8')).not.toContain('Brand')
  writeFileSync(file, '// moved\n' + source)
  const restarted = setupChanges(root)
  const next = await restarted.scan()
  expect(next.items.map((row) => row.excluded)).toEqual([false, true, false])
  expect(next.items[0]?.occurrence).toBe(marker.occurrence)
  expect(() => restarted.excludeCopy({ id: report.items[0]!.id, excluded: true })).toThrow()
  restarted.excludeCopy({ id: next.items[1]!.id, excluded: false })
  const restored = await restarted.scan()
  expect(restored.items.some((row) => row.excluded)).toBe(false)
  restarted.excludeCopy({ id: restored.items[2]!.id, excluded: true })
  expect((await restarted.scan()).items[2]?.excluded).toBe(true)
  writeFileSync(file, source.replace('Name', 'Surname'))
  expect((await restarted.scan()).items[2]?.excluded).toBe(false)
})

it('resurfaces an excluded phrase when text after an expression changes', async () => {
  const root = fixture()
  const file = join(root, 'app/page.tsx')
  const session = setupChanges(root)
  writeFileSync(file, 'const label = <p>Hello {name}, welcome</p>')
  const report = await session.scan()
  session.excludeCopy({ id: report.items[0]!.id, excluded: true })
  expect((await session.scan()).items[0]?.excluded).toBe(true)
  writeFileSync(file, 'const label = <p>Hello {name}, welcome back</p>')
  expect((await session.scan()).items[0]?.excluded).toBe(false)
})

function liveFixture() {
  const root = fixture()
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      dependencies: { next: '^16', 'next-intl': '^4' },
      devDependencies: { 'dev-i18n-studio': '^0.1.0-beta.1' },
    }),
  )
  return root
}
it.each(['browser', 'profile'])(
  'reviews, applies and undoes live %s inspection across restarts',
  (strategy) => {
    const root = liveFixture()
    const input = { ...policy, strategy, livePreview: true, features: ['cart'] } as const
    const session = setupChanges(root)
    session.apply(input)
    const read = (file: string) => readFileSync(join(root, file), 'utf8')
    expect(read('next.config.ts')).toContain('studioRules()')
    expect(read('i18n-studio.config.ts')).toContain('features/cart/i18n')
    expect(read('app/layout.tsx')).toContain("process.env.NODE_ENV === 'development'")
    expect(read('shared/i18n/request.ts')).toContain('getStudioLanguage')
    expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl'])
    setupChanges(root).undo()
    expect(read('app/layout.tsx')).toBe(layout)
    expect(readdirSync(root)).not.toContain('i18n-studio.config.ts')
  },
)
it('keeps preview languages in sync when adding a language and undoing', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true })
  session.keep()
  const review = session.maintenance({ defaultLocale: 'pl', add: ['sv'] })
  session.apply({ maintenance: review.id })
  const config = () => readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')
  expect(config()).toContain('"sv"')
  setupChanges(root).undo()
  expect(config()).not.toContain('"sv"')
})
it('rejects live preview without a declared package or over an existing config', () => {
  const input = { ...policy, livePreview: true }
  expect(() => setupChanges(fixture()).apply(input)).toThrow()
  const root = liveFixture()
  writeFileSync(join(root, 'i18n-studio.config.ts'), 'custom')
  expect(() => setupChanges(root).apply(input)).toThrow()
  expect(() => setupChanges(root).apply({ ...policy, livePreview: 'true' })).toThrow()
  expect(readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')).toBe('custom')
})

it('preserves custom Studio settings and hides stale launch instructions', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true })
  session.keep()
  const file = join(root, 'i18n-studio.config.ts')
  const custom = readFileSync(file, 'utf8').replace('localhost:3000', 'localhost:3600')
  writeFileSync(file, custom)
  expect(session.configured?.locales).toEqual(['en', 'pl'])
  expect(session.configured?.livePreview).toBeFalsy()
  expect(() => session.maintenance({ defaultLocale: 'en', add: ['de'] })).toThrow()
  expect(readFileSync(file, 'utf8')).toBe(custom)
})
it('prevents a maintenance update from shadowing the profile preview mode', () => {
  const session = setupChanges(liveFixture())
  session.apply({ ...policy, livePreview: true })
  session.keep()
  expect(() => session.maintenance({ defaultLocale: 'pl', add: ['profile'] })).toThrow()
})

it('links only selected exact copies across files and previews UI roles', async () => {
  const root = fixture()
  const a = join(root, 'app/a.tsx'),
    b = join(root, 'app/b.tsx')
  const button =
    'export function SendForm(){return <><button>Send</button><button>Send</button><label>Send</label><p>send</p></>}'
  const link =
    "import { useTranslations } from 'next-intl';export function Footer(){const t=useTranslations('actions');return <a href='/'>Send</a>}"
  writeFileSync(a, button)
  writeFileSync(b, link)
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const { items } = await session.scan()
  const copies = items.filter((row) => row.text === 'Send')
  expect(copies.map((row) => row.role)).toEqual(['Button', 'Button', 'Label', 'Link'])
  expect(copies[0]?.component).toBe('SendForm')
  const ids = [copies[0]!.id, copies[1]!.id, copies[3]!.id]
  const input = { ids, locale: 'en', key: 'actions.send', values: { en: 'Send', pl: 'Wyślij' } }
  expect(() => session.reviewCopy({ ...input, ids: [...ids, ids[0]] })).toThrow()
  expect(() =>
    session.reviewCopy({ ...input, ids: [...ids, items.find((i) => i.text === 'send')!.id] }),
  ).toThrow()
  const first = session.reviewCopy(input)
  expect(first.changes).toHaveLength(3)
  expect(readFileSync(a, 'utf8')).toBe(button)
  writeFileSync(b, link + ' ')
  expect(() => session.applyCopy({ token: first.token })).toThrow()
  expect(readFileSync(a, 'utf8')).toBe(button)
  writeFileSync(b, link)
  const pl = join(root, 'shared/i18n/pl.json')
  const stale = session.reviewCopy(input)
  writeFileSync(pl, '{"other":"Inne"}')
  expect(() => session.applyCopy({ token: stale.token })).toThrow()
  expect(readFileSync(a, 'utf8')).toBe(button)
  expect(readFileSync(b, 'utf8')).toBe(link)
  const review = session.reviewCopy(input)
  session.applyCopy({ token: review.token })
  expect(readFileSync(a, 'utf8')).toContain(
    "<button>{t('actions.send')}</button><button>{t('actions.send')}</button><label>Send</label><p>send</p>",
  )
  expect(readFileSync(b, 'utf8')).toContain("{t('send')}")
  expect(JSON.parse(readFileSync(pl, 'utf8'))).toEqual({
    other: 'Inne',
    actions: { send: 'Wyślij' },
  })
})

it('reuses one existing key for 15 occurrences and skips exclusions', async () => {
  const root = fixture()
  const file = join(root, 'app/page.tsx')
  writeFileSync(
    file,
    "import {useTranslations} from 'next-intl'; export function Page(){const t=useTranslations();return <>" +
      '<button>Read more</button>'.repeat(16) +
      '</>}',
  )
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  writeFileSync(join(root, 'shared/i18n/en.json'), '{"read":"Read more"}')
  writeFileSync(join(root, 'shared/i18n/pl.json'), '{"read":"Czytaj dalej"}')
  const scan = await session.scan()
  session.excludeCopy({ id: scan.items[3]!.id, excluded: true })
  const { items } = await session.scan()
  const input = { key: 'read', locale: 'en', reuse: true }
  expect(() => session.reviewCopy({ ...input, ids: items.map((i) => i.id) })).toThrow()
  const plan = session.reviewCopy({
    ...input,
    ids: items.filter((i) => !i.excluded).map((i) => i.id),
  })
  session.applyCopy({ token: plan.token })
  expect(readFileSync(file, 'utf8').split("{t('read')}")).toHaveLength(16)
  expect(readFileSync(file, 'utf8')).toContain('<button>Read more</button>')
})

it('distinguishes identical labels by column and recognizes wrapped and custom controls', async () => {
  const root = fixture()
  writeFileSync(
    join(root, 'app/card.tsx'),
    'export function Card(){return <><button><span>Send</span></button><label>Send</label><Button>Send</Button><div role="button">Send</div><button translate="no">Send</button></>}',
  )
  const { items } = await setupChanges(root).scan()
  expect(items.map((row) => row.role)).toEqual(['Button', 'Label', 'Button', 'Button'])
  expect(new Set(items.map((item) => item.column)).size).toBe(4)
  expect(items[2]?.plain).toBe(false)
})

it('rejects a selected source replaced with a link after scanning', async () => {
  const root = fixture()
  const file = join(root, 'app/page.tsx')
  const original = 'export function Page(){return <button>Send</button>}'
  writeFileSync(file, original)
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const { items } = await session.scan()
  renameSync(file, file + '.bak')
  symlinkSync(file + '.bak', file)
  expect(() =>
    session.reviewCopy({
      ids: [items[0]!.id],
      locale: 'en',
      key: 'send',
      values: { en: 'Send', pl: 'Wyślij' },
    }),
  ).toThrow()
})

it('matches formatted JSX across screens without collapsing meaningful spaces or changing indentation', async () => {
  const root = fixture()
  const file = join(root, 'app/read.tsx')
  const source =
    "import { useTranslations } from 'next-intl'\nexport function Read(){const t=useTranslations();return <>\n  <button>\n    Read more\n  </button><a>Read more</a><p>Read  more</p></>}"
  writeFileSync(file, source)
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const { items } = await session.scan()
  const ids = items.filter((item) => item.role && item.text === 'Read more').map((item) => item.id)
  expect(ids).toHaveLength(2)
  const plan = session.reviewCopy({
    ids,
    locale: 'en',
    key: 'read',
    values: { en: 'Read more', pl: 'Czytaj dalej' },
  })
  session.applyCopy({ token: plan.token })
  expect(readFileSync(file, 'utf8')).toBe(source.replaceAll('Read more', "{t('read')}"))
})

it.each(['always', 'as-needed'])(
  'keeps live %s URL previews recoverable across default language changes',
  (prefix) => {
    const root = liveFixture()
    writeFileSync(join(root, 'app/page.tsx'), pageSource)
    const session = setupChanges(root)
    const input = {
      ...routing,
      defaultLocale: 'en',
      prefix,
      livePreview: true,
      basePath: '/store',
      features: ['cart'],
    }
    const review = session.migration(input)
    expect(review.id).toEqual(expect.any(String))
    const config = () => readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')
    const home = (code: string) => (prefix === 'always' ? '/store/' + code : '/store')
    expect(review.files.find((file) => file.path === 'i18n-studio.config.ts')?.content).toContain(
      '"path": "' + home('en') + '"',
    )
    session.apply({ migration: review.id })
    expect(config()).toContain('features/cart/i18n')
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    setupChanges(root).undo()
    expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
    expect(readdirSync(root)).not.toContain('i18n-studio.config.ts')
    const fresh = setupChanges(root)
    fresh.apply({ migration: fresh.migration(input).id })
    fresh.keep()
    const current = setupChanges(root)
    current.apply({ maintenance: current.maintenance({ add: [], defaultLocale: 'pl' }).id })
    expect(config()).toContain('"path": "' + home('pl') + '"')
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    setupChanges(root).undo()
    expect(config()).toContain('"path": "' + home('en') + '"')
  },
)

it('rejects unsupported URL preview requests before moving pages', () => {
  const input = { ...routing, livePreview: true }
  expect(setupChanges(routeFixture()).migration(input).id).toBeUndefined()
  const root = liveFixture()
  writeFileSync(join(root, 'app/page.tsx'), pageSource)
  expect(setupChanges(root).migration({ ...input, livePreview: 'true' }).id).toBeUndefined()
  writeFileSync(join(root, 'i18n-studio.config.ts'), 'custom')
  expect(setupChanges(root).migration(input).id).toBeUndefined()
})

it.each([
  { strategy: 'browser', root: 'url', path: '/pl' },
  { strategy: 'url', prefix: 'always', root: 'browser', path: '/' },
])(
  'respects the home rule over the $strategy default in live mixed previews',
  ({ root: strategy, path, ...base }) => {
    const root = liveFixture()
    writeFileSync(join(root, 'app/page.tsx'), pageSource)
    const session = setupChanges(root)
    const review = session.migration({
      ...mixed,
      ...base,
      livePreview: true,
      routeRules: [{ path: '/', scope: 'exact', strategy }],
    })
    expect(review.id).toBeTruthy()
    session.apply({ migration: review.id })
    expect(readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')).toContain(
      '"path": "' + path + '"',
    )
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    session.keep()
    const current = setupChanges(root)
    current.apply({ maintenance: current.maintenance({ add: [], defaultLocale: 'en' }).id })
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    setupChanges(root).undo()
    expect(readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')).toContain(
      '"path": "' + path + '"',
    )
    expect(setupChanges(root).configured?.livePreview).toBe(true)
  },
)

it('generates only reviewed page views and preserves them through maintenance', () => {
  const root = liveFixture()
  for (const path of ['(public)/about', 'projects/[id]', 'docs/[...slug]', 'blog/[[...parts]]']) {
    mkdirSync(join(root, 'app', path), { recursive: true })
    writeFileSync(join(root, 'app', path, 'page.tsx'), pageSource)
  }
  const session = setupChanges(root)
  const viewPaths = ['/about', '/projects/42', '/docs/intro/examples', '/blog']
  session.apply({ ...policy, livePreview: true, viewPaths })
  const views = () =>
    JSON.parse(
      readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8').slice('export default '.length),
    ).views
  expect(views().map((view: { path: string }) => view.path)).toEqual(viewPaths)
  session.keep()
  const current = setupChanges(root)
  current.apply({ maintenance: current.maintenance({ add: ['sv'], defaultLocale: 'en' }).id })
  expect(setupChanges(root).configured?.livePreview).toBe(true)
  setupChanges(root).undo()
  expect(views().map((view: { path: string }) => view.path)).toEqual(viewPaths)
})

it('rejects invented, stale, duplicate and unsafe view paths before writing', () => {
  const root = liveFixture()
  mkdirSync(join(root, 'app/[id]'))
  writeFileSync(join(root, 'app/[id]/page.tsx'), pageSource)
  const session = setupChanges(root)
  for (const viewPaths of [
    [],
    ['/ok', '/ok'],
    ['//host'],
    ['/..'],
    ['/%2e'],
    ['/42?x'],
    ['/[id]'],
    ['/a/b'],
    ['/'],
  ]) {
    expect(() => session.apply({ ...policy, livePreview: true, viewPaths })).toThrow()
  }
  expect(() => session.apply({ ...policy, viewPaths: ['/42'] })).toThrow()
  rmSync(join(root, 'app/[id]/page.tsx'))
  expect(() => session.apply({ ...policy, livePreview: true, viewPaths: ['/42'] })).toThrow()
  expect(readdirSync(root)).not.toContain('i18n-studio.config.ts')
})

it('localizes each reviewed view using its own route rule and tracks a changed default', () => {
  const root = liveFixture()
  mkdirSync(join(root, 'app/projects/[id]'), { recursive: true })
  writeFileSync(join(root, 'app/page.tsx'), pageSource)
  writeFileSync(join(root, 'app/projects/[id]/page.tsx'), pageSource)
  const session = setupChanges(root)
  const review = session.migration({
    ...mixed,
    livePreview: true,
    viewPaths: ['/', '/projects/42'],
  })
  expect(review.id).toBeTruthy()
  session.apply({ migration: review.id })
  const config = () => readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')
  expect(config()).toContain('"path": "/"')
  expect(config()).toContain('"path": "/pl/projects/42"')
  session.keep()
  const current = setupChanges(root)
  current.apply({ maintenance: current.maintenance({ add: [], defaultLocale: 'en' }).id })
  expect(config()).toContain('"path": "/en/projects/42"')
  setupChanges(root).undo()
  expect(config()).toContain('"path": "/pl/projects/42"')
})

const launch = { appPort: 3101, studioPort: 4501, script: true } as const
it.each(['browser', 'url', 'mixed'])(
  'keeps custom ports and an optional script recoverable for %s setup',
  (strategy) => {
    const root = liveFixture()
    const path = join(root, 'package.json')
    const pkg = JSON.parse(readFileSync(path, 'utf8'))
    const original =
      JSON.stringify(
        { ...pkg, scripts: { dev: 'next dev', unrelated: 'private command' } },
        null,
        '\t',
      ).replaceAll('\n', '\r\n') + '\r\n'
    writeFileSync(path, original)
    writeFileSync(join(root, 'app/page.tsx'), pageSource)
    const session = setupChanges(root)
    const input = {
      ...(strategy === 'url' ? routing : strategy === 'mixed' ? mixed : policy),
      livePreview: true,
      launch,
      viewPaths: ['/'],
    }
    if (strategy === 'browser') session.apply(input)
    else {
      const review = session.migration(input)
      expect(review.id).toBeTruthy()
      expect(JSON.stringify(review)).not.toContain('private command')
      session.apply({ migration: review.id })
    }
    const config = readFileSync(join(root, 'i18n-studio.config.ts'), 'utf8')
    expect(config).toContain('http://localhost:3101')
    expect(config).toContain('"studioPort": 4501')
    const written = readFileSync(path, 'utf8')
    expect(written).toContain('\r\n\t\t"dev": "next dev"')
    expect(JSON.parse(written).scripts).toEqual({
      dev: 'next dev',
      unrelated: 'private command',
      'dev:i18n': 'dev-i18n-studio dev -- next dev --hostname localhost --port 3101',
    })
    const reopened = setupChanges(root)
    expect(reopened.connectionStatus).toMatchObject({ livePreview: true, launch })
    expect(reopened.verification?.files.every((row) => row.status === 'matched')).toBe(true)
    writeFileSync(path, written + ' ')
    expect(() => reopened.undo()).toThrow()
    writeFileSync(path, written)
    reopened.undo()
    expect(readFileSync(path, 'utf8')).toBe(original)
  },
)
it('keeps custom ports when adding languages without modifying package scripts', () => {
  const root = liveFixture()
  const original = readFileSync(join(root, 'package.json'), 'utf8')
  const session = setupChanges(root)
  const ports = { appPort: 3200, studioPort: 4800 }
  session.apply({ ...policy, livePreview: true, launch: ports })
  session.keep()
  const active = setupChanges(root)
  active.apply({ maintenance: active.maintenance({ add: ['sv'], defaultLocale: 'en' }).id })
  expect(setupChanges(root).connectionStatus).toMatchObject({ livePreview: true, launch: ports })
  expect(readFileSync(join(root, 'package.json'), 'utf8')).toBe(original)
})
it('refuses invalid ports and script flags before setup', () => {
  const session = setupChanges(liveFixture())
  for (const change of [
    { appPort: 0 },
    { studioPort: 80 },
    { appPort: 4501 },
    { appPort: 65536 },
    { studioPort: 4200.5 },
    { appPort: '3100;exit' },
    { script: 'test' },
    { other: 0 },
  ]) {
    expect(() =>
      session.apply({ ...policy, livePreview: true, launch: { ...launch, ...change } }),
    ).toThrow()
  }
  expect(() => session.apply({ ...policy, launch })).toThrow()
})
it('protects pre-existing scripts and detects changes since review', () => {
  const root = liveFixture()
  const path = join(root, 'package.json')
  const original = JSON.parse(readFileSync(path, 'utf8'))
  const input = { ...policy, livePreview: true, launch }
  const stale = setupChanges(root)
  writeFileSync(path, JSON.stringify({ ...original, extra: 1 }))
  expect(() => stale.apply(input)).toThrow()
  for (const key of ['dev:i18n', 'predev:i18n', 'postdev:i18n']) {
    const content = JSON.stringify({ ...original, scripts: { [key]: 'private command' } })
    writeFileSync(path, content)
    const session = setupChanges(root)
    expect(JSON.stringify(session.report)).not.toContain('private command')
    expect(() => session.apply(input)).toThrow()
    expect(readFileSync(path, 'utf8')).toBe(content)
  }
  expect(readdirSync(root)).not.toContain('i18n-studio.config.ts')
})

it('stops recommending a replacement command after an external package edit', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true, launch })
  session.keep()
  const path = join(root, 'package.json')
  const pkg = JSON.parse(readFileSync(path, 'utf8'))
  pkg.scripts['dev:i18n'] = 'custom command'
  writeFileSync(path, JSON.stringify(pkg))
  expect(setupChanges(root).connectionStatus.launch).toEqual({ appPort: 3101, studioPort: 4501 })
})
it('refuses to recover an unrelated manifest edit through a script record', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true, launch })
  const file = join(stateDirectory(root), readdirSync(stateDirectory(root))[0]!)
  const record = JSON.parse(readFileSync(file, 'utf8'))
  const change = record.changes.find((row: { path: string }) => row.path === 'package.json')
  change.to = JSON.stringify({ ...JSON.parse(change.to), scripts: { unrelated: 'unexpected' } })
  writeFileSync(file, JSON.stringify(record))
  expect(() => setupChanges(root)).toThrow('Invalid recovery data')
})

const existingConfig = `import type { NextConfig } from 'next'

// private config
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  images: { remotePatterns: [{ protocol: 'https', hostname: 'images.example.org' }] },
}
export default nextConfig;
`
const existingLayout = `import './globals.css'
import { Providers } from './providers'
export const metadata = { title: 'Private metadata' }
export default function RootLayout({children}: Readonly<{children: React.ReactNode}>) {
  return (
    <html lang="en" suppressHydrationWarning className="theme">
      <body className="app"><Providers>{children}</Providers></body>
    </html>
  )
}
`

it.each(['browser', 'profile', 'url', 'mixed'])(
  'preserves custom settings, providers and private metadata across %s setup',
  (strategy) => {
    const root = liveFixture()
    const config = join(root, 'next.config.ts')
    const file = join(root, 'app/layout.tsx')
    const crlf = (text: string) => text.replaceAll('\n', '\r\n')
    writeFileSync(config, crlf(existingConfig))
    writeFileSync(file, crlf(existingLayout))
    writeFileSync(join(root, 'app/page.tsx'), pageSource)
    const session = setupChanges(root)
    const input = {
      ...(strategy === 'url' ? routing : strategy === 'mixed' ? mixed : { ...policy, strategy }),
      livePreview: true,
    }
    const review = strategy === 'url' || strategy === 'mixed' ? session.migration(input) : undefined
    for (const result of [session.report, review, integrationPlan(session.report, policy)]) {
      expect(JSON.stringify(result ?? {})).not.toMatch(
        /Private metadata|private config|images.example.org/,
      )
    }
    if (review) {
      expect(review.id).toBeTruthy()
      session.apply({ migration: review.id })
    } else session.apply(input)
    const next = readFileSync(config, 'utf8')
    expect(next).toContain('images.example.org')
    expect(next).toContain('poweredByHeader: false')
    expect(next).toContain('studioRules()')
    expect(next).toContain('withNextIntl(')
    expect(next).not.toMatch(/(?<!\r)\n/)
    const localized = strategy === 'url'
    const source = readFileSync(localized ? join(root, 'app/[locale]/layout.tsx') : file, 'utf8')
    expect(source).toContain("title: 'Private metadata'")
    expect(source).toContain(localized ? "'../globals.css'" : "'./globals.css'")
    expect(source).toContain(localized ? "'../providers'" : "'./providers'")
    expect(source).toContain('suppressHydrationWarning className="theme"')
    expect(source).toContain('<body className="app"><NextIntlClientProvider>')
    expect(source).toContain('<Providers>{children}</Providers></NextIntlClientProvider>')
    expect(source).toContain('lang={')
    expect(source).not.toMatch(/(?<!\r)\n/)
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    setupChanges(root).undo()
    expect(readFileSync(file, 'utf8')).toBe(crlf(existingLayout))
    expect(readFileSync(config, 'utf8')).toBe(crlf(existingConfig))
  },
)

it('preserves an inline config and async server layout through maintenance and stale review checks', () => {
  const root = fixture()
  const config = join(root, 'next.config.ts')
  const source = 'export default { reactStrictMode: true }'
  writeFileSync(config, source)
  writeFileSync(
    join(root, 'app/layout.tsx'),
    existingLayout
      .replace('function RootLayout', 'async function RootLayout')
      .replace(' lang="en"', ''),
  )
  const stale = setupChanges(root)
  writeFileSync(config, source.replace('true', 'false'))
  expect(() => stale.apply(policy)).toThrow()
  const session = setupChanges(root)
  session.apply(policy)
  expect(readFileSync(config, 'utf8')).toContain('reactStrictMode: false')
  session.keep()
  const active = setupChanges(root)
  active.apply({ maintenance: active.maintenance({ add: ['sv'], defaultLocale: 'en' }).id })
  expect(setupChanges(root).configured?.locales).toContain('sv')
  setupChanges(root).undo()
  expect(readFileSync(config, 'utf8')).toContain('reactStrictMode: false')
})
it.each([
  'export default wrap({})',
  'export default { ...settings }',
  'export default { turbopack: { rules: {} } }',
  'export default { i18n: {} }',
  'export default {reactStrictMode: process.env.FLAG}',
])('leaves conflicting settings manual for %s', (source) => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.ts'), source)
  expect(() => setupChanges(root).apply(policy)).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
})
it.each([
  "'use client'\n" + existingLayout,
  existingLayout.replace('lang="en"', 'lang={language}'),
  existingLayout.replace('lang="en"', '{...props}'),
  existingLayout.replace('{children}</Providers>', '{children}{children}</Providers>'),
  existingLayout.replace('return (', 'if (!children) return null; return ('),
])('keeps unsafe layout edits manual %#', (source) => {
  const root = fixture()
  writeFileSync(join(root, 'app/layout.tsx'), source)
  expect(() => setupChanges(root).apply(policy)).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
})

it('describes private updates without offering a replacement config for download', () => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.ts'), existingConfig)
  writeFileSync(join(root, 'app/layout.tsx'), existingLayout)
  const files = integrationPlan(analyzeProject(root), policy).files
  expect(files.find((row) => row.path === 'next.config.ts')?.content).toContain(
    '...studioNextConfig',
  )
  expect(files.find((row) => row.path === 'app/layout.tsx')?.content).toContain('Keep existing')
})

it('preserves comments that mention generated settings without corrupting recovery', () => {
  const root = fixture()
  const source = '// studioRules() and skipProxyUrlNormalize: are not enabled\n' + existingConfig
  writeFileSync(join(root, 'next.config.ts'), source)
  const session = setupChanges(root)
  session.apply(policy)
  setupChanges(root).undo()
  expect(readFileSync(join(root, 'next.config.ts'), 'utf8')).toBe(source)
})

it('keeps React hooks manual when converting a server layout to async', () => {
  const root = fixture()
  writeFileSync(
    join(root, 'app/layout.tsx'),
    existingLayout.replace('return (', 'const data = useData(); return ('),
  )
  expect(() => setupChanges(root).apply(policy)).toThrow()
})

it('rejects forged custom originals and leaves user changes alone', () => {
  const root = fixture()
  const file = join(root, 'app/layout.tsx')
  writeFileSync(file, existingLayout)
  const session = setupChanges(root)
  session.apply(policy)
  const current = readFileSync(file, 'utf8')
  writeFileSync(file, current + ' ')
  expect(() => setupChanges(root).undo()).toThrow()
  writeFileSync(file, current)
  const recordPath = join(stateDirectory(root), readdirSync(stateDirectory(root))[0]!)
  const record = JSON.parse(readFileSync(recordPath, 'utf8'))
  record.changes.find((row: { path: string }) => row.path === 'app/layout.tsx').to =
    existingLayout.replace('Private metadata', 'unrelated')
  writeFileSync(recordPath, JSON.stringify(record))
  expect(() => setupChanges(root)).toThrow('Invalid recovery data')
})

it('requires manual relocation for a layout that loads a local font', () => {
  const root = fixture()
  const source =
    "import localFont from 'next/font/local'\nconst brand = localFont({src:'./brand.woff2'})\n" +
    existingLayout
  writeFileSync(join(root, 'app/layout.tsx'), source)
  writeFileSync(join(root, 'app/page.tsx'), pageSource)
  const review = setupChanges(root).migration(routing)
  expect(review.reason).toContain('relative references manually')
  expect(review.id).toBeUndefined()
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(source)
})

it('only prepares the current generated preview with the exact reviewed ports', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  const ports = { appPort: 3001, studioPort: 4401 }
  expect(() => session.preview(ports)).toThrow()
  session.apply({ ...policy, livePreview: true, launch: ports })
  expect(session.preview(ports).origin).toBe('http://localhost:4401')
  expect(() => session.preview({ ...ports, appPort: 3002 })).toThrow()
  expect(() => session.preview({ ...ports, command: 'other' })).toThrow()
  session.keep()
  expect(session.preview(ports).client.appOrigin).toBe('http://localhost:3001')
  writeFileSync(join(root, 'i18n-studio.config.ts'), 'throw Error("private")')
  expect(() => session.preview(ports)).toThrow('Review')
})

function previousIntegration() {
  const root = routeFixture()
  const session = setupChanges(root)
  session.apply({ migration: session.migration({ ...routing, basePath: '/store' }).id })
  session.keep()
  const proxy = join(root, 'proxy.ts')
  const config = join(root, 'next.config.ts')
  const oldProxy = readFileSync(
    new URL('../../../../tests/fixtures/beta0-proxy.txt', import.meta.url),
    'utf8',
  ).replaceAll('\n', '\r\n')
  const oldConfig = readFileSync(config, 'utf8')
    .replace(
      /export default withNextIntl[^]*$/,
      'export default withNextIntl({"basePath":"/store"})\n',
    )
    .replaceAll('\n', '\r\n')
  writeFileSync(proxy, oldProxy)
  writeFileSync(config, oldConfig)
  return { root, proxy, config, oldProxy, oldConfig }
}

it('reviews generated integration upgrades separately and restores exact prior versions on restart', () => {
  const { root, proxy, config, oldProxy, oldConfig } = previousIntegration()
  const catalog = join(root, 'shared/i18n/en.json')
  writeFileSync(catalog, '{"label":"Keep this"}')
  const session = setupChanges(root)
  expect(session.existing().installation?.upgrade.paths).toEqual(['next.config.ts', 'proxy.ts'])
  const plan = session.maintenance({ upgrade: true })
  expect(plan.files.map((file) => file.path)).toEqual(['next.config.ts', 'proxy.ts'])
  expect(JSON.stringify(plan)).not.toContain('Keep this')
  expect(readFileSync(proxy, 'utf8')).toBe(oldProxy)
  expect(readFileSync(config, 'utf8')).toBe(oldConfig)
  expect(() => session.apply({ maintenance: 'wrong' })).toThrow()
  session.apply({ maintenance: plan.id })
  expect(readFileSync(proxy, 'utf8')).toContain('next-action')
  expect(readFileSync(proxy, 'utf8')).toContain('["/","/products/[id]"]')
  expect(readFileSync(proxy, 'utf8')).toContain('/icon.svg')
  expect(readFileSync(config, 'utf8')).toContain('skipProxyUrlNormalize')
  for (const path of [proxy, config]) expect(readFileSync(path, 'utf8')).not.toMatch(/(?<!\r)\n/)
  const active = setupChanges(root)
  expect(active.verification?.files.every((row) => row.status === 'matched')).toBe(true)
  active.undo()
  expect(readFileSync(proxy, 'utf8')).toBe(oldProxy)
  expect(readFileSync(config, 'utf8')).toBe(oldConfig)
  expect(readFileSync(catalog, 'utf8')).toBe('{"label":"Keep this"}')
})

it('rejects a stale upgrade without exposing or replacing a customized proxy', () => {
  const { root, config, proxy, oldConfig, oldProxy } = previousIntegration()
  const session = setupChanges(root)
  expect(() => session.maintenance({ upgrade: true, add: ['sv'] })).toThrow()
  const plan = session.maintenance({ upgrade: true })
  const local = oldProxy + '// private changes'
  writeFileSync(proxy, local)
  expect(() => session.apply({ maintenance: plan.id })).toThrow()
  expect(readFileSync(config, 'utf8')).toBe(oldConfig)
  const check = setupChanges(root)
  expect(check.existing().installation?.upgrade.manual).toEqual(['proxy.ts'])
  expect(JSON.stringify(check.existing())).not.toContain('private changes')
  expect(() => check.maintenance({ upgrade: true })).toThrow()
  expect(readFileSync(proxy, 'utf8')).toBe(local)
})

it('blocks edits after upgrade and rejects forged proxy recovery records', () => {
  const { root, config, proxy } = previousIntegration()
  const session = setupChanges(root)
  session.apply({ maintenance: session.maintenance({ upgrade: true }).id })
  const upgraded = readFileSync(config, 'utf8')
  writeFileSync(config, upgraded + '// user')
  expect(() => setupChanges(root).undo()).toThrow()
  expect(readFileSync(proxy, 'utf8')).toContain('next-action')
  const dir = stateDirectory(root)
  const path = join(dir, readdirSync(dir)[0]!)
  const record = JSON.parse(readFileSync(path, 'utf8'))
  record.changes.find((row: { path: string }) => row.path === 'proxy.ts').to += '// injected'
  writeFileSync(path, JSON.stringify(record))
  expect(() => setupChanges(root)).toThrow('Invalid recovery data')
})

it('never offers an upgrade for an already current installation', () => {
  const root = routeFixture()
  const session = setupChanges(root)
  session.apply({ migration: session.migration(routing).id })
  session.keep()
  expect(session.existing().installation?.upgrade).toEqual({ paths: [], manual: [] })
  expect(() => session.maintenance({ upgrade: true })).toThrow()
})

it('keeps current custom Next.js settings out of the upgrade review', () => {
  const root = routeFixture()
  writeFileSync(join(root, 'next.config.ts'), existingConfig)
  const session = setupChanges(root)
  session.apply({ migration: session.migration(routing).id })
  session.keep()
  expect(session.existing().installation?.upgrade).toEqual({ paths: [], manual: [] })
})

it('reuses unchanged source analysis and replaces removed, moved and invalid entries', async () => {
  const root = fixture()
  const file = join(root, 'app/card.tsx')
  const moved = join(root, 'app/new.tsx')
  writeFileSync(file, '<p>First</p>')
  const session = setupChanges(root)
  const cold = await session.scan()
  expect(cold).toMatchObject({ scanned: 2, reused: 0 })
  const warm = await session.scan()
  expect(warm.reused).toBe(2)
  expect(warm.items[0]?.id).not.toBe(cold.items[0]?.id)
  expect(warm.items[0]?.occurrence).toBe(cold.items[0]?.occurrence)
  writeFileSync(file, '<p>Other</p>')
  const edit = await session.scan()
  expect(edit.reused).toBe(1)
  expect(edit.items.map((item) => item.text)).toEqual(['Other'])
  renameSync(file, moved)
  const renamed = await session.scan()
  expect(renamed.items.map((item) => item.path)).toEqual(['app/new.tsx'])
  expect(renamed.items[0]?.occurrence).not.toBe(edit.items[0]?.occurrence)
  writeFileSync(moved, '<p>')
  expect(await session.scan()).toMatchObject({ items: [], skipped: 1 })
  rmSync(moved)
  expect(await session.scan()).toMatchObject({ items: [], scanned: 1, reused: 1 })
  writeFileSync(file, '<p>Other</p>')
  expect((await session.scan()).reused).toBe(1)
  expect((await setupChanges(root).scan()).reused).toBe(0)
})

it('refreshes catalog matches and exclusions for cached candidates', async () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  writeFileSync(join(root, 'app/card.tsx'), 'export function Card(){return <button>Send</button>}')
  const first = await session.scan()
  const id = first.items.find((row) => row.text === 'Send')!.id
  session.excludeCopy({ id, excluded: true })
  writeFileSync(join(root, 'shared/i18n/en.json'), '{"send":"Send"}')
  writeFileSync(join(root, 'shared/i18n/pl.json'), '{"send":"Wyślij"}')
  const next = await session.scan()
  expect(next.reused).toBe(first.scanned)
  expect(next.items.find((row) => row.text === 'Send')).toMatchObject({
    excluded: true,
    matches: { en: ['send'] },
  })
  expect(() => session.excludeCopy({ id, excluded: false })).toThrow()
})

it('reloads project-relative directory exclusions before scanning and applying a review', async () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const ignore = join(root, '.i18n-studioignore')
  const source = 'export function Card(){return <button>Send</button>}'
  for (const path of ['old', 'oldest']) {
    mkdirSync(join(root, 'app', path))
    writeFileSync(join(root, 'app', path, 'card.tsx'), source)
  }
  const first = await session.scan()
  const id = first.items.find((row) => row.path === 'app/old/card.tsx')!.id
  const plan = session.reviewCopy({
    id,
    key: 'send',
    locale: 'en',
    values: { en: 'Send', pl: 'Wyślij' },
  })
  writeFileSync(ignore, '# Archived\r\napp/old/\r\n')
  expect(() => session.applyCopy({ token: plan.token })).toThrow('Scan again')
  expect(readFileSync(join(root, 'app/old/card.tsx'), 'utf8')).toBe(source)
  expect(readFileSync(join(root, 'shared/i18n/en.json'), 'utf8')).toBe('{}\n')
  const next = await session.scan()
  expect(next.items.filter((row) => row.text === 'Send').map((row) => row.path)).toEqual([
    'app/oldest/card.tsx',
  ])
  expect(next.ignoredDirectories).toBe(1)
  rmSync(ignore)
  const restored = await session.scan()
  expect(restored.items.filter((row) => row.text === 'Send')).toHaveLength(2)
  expect(restored.reused).toBe(restored.scanned - 1)
})

it('fails closed on invalid or linked scan exclusions and invalidates the last scan', async () => {
  const root = fixture()
  writeFileSync(join(root, 'app/card.tsx'), '<p>Send</p>')
  const session = setupChanges(root)
  const id = (await session.scan()).items[0]!.id
  const ignore = join(root, '.i18n-studioignore')
  for (const value of ['../app', '/app', 'app/**', 'app//folder', 'app/../other']) {
    writeFileSync(ignore, value)
    await expect(session.scan()).rejects.toThrow('.i18n-studioignore')
  }
  rmSync(ignore)
  symlinkSync(join(root, 'package.json'), ignore)
  await expect(session.scan()).rejects.toThrow('.i18n-studioignore')
  rmSync(ignore)
  expect(() => session.excludeCopy({ id, excluded: true })).toThrow()
})

it('reports progress and scans past the former file and byte limits', async () => {
  const root = fixture()
  for (let n = 0; n < 2001; n++) writeFileSync(join(root, n + '.ts'), '//' + 'x'.repeat(8500))
  writeFileSync(join(root, 'z.tsx'), '<button>Last result</button>')
  const counts: number[] = []
  const result = await setupChanges(root).scan({
    progress: ({ scanned }) => {
      counts.push(scanned)
    },
  })
  expect(result.scanned).toBe(2003)
  expect(result.items.at(-1)?.text).toBe('Last result')
  expect(counts.some((count) => count > 0 && count < 2003)).toBe(true)
  expect(counts.at(-1)).toBe(2003)
  expect(counts).toEqual([...counts].sort((a, b) => a - b))
})

it('discards canceled work, expires previous IDs and allows immediate retry', async () => {
  const root = fixture()
  const session = setupChanges(root)
  writeFileSync(join(root, 'card.tsx'), '<p>Old</p>')
  const id = (await session.scan()).items[0]!.id
  for (let n = 0; n < 100; n++) writeFileSync(join(root, n + '.tsx'), '<p>Label</p>')
  const controller = new AbortController()
  await expect(
    session.scan({
      signal: controller.signal,
      progress: ({ scanned }) => {
        if (scanned) controller.abort()
      },
    }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(() => session.excludeCopy({ id, excluded: true })).toThrow()
  const complete = await session.scan()
  expect(complete.items.length).toBe(101)
  expect(complete.reused).toBe(2)
})

it('prevents a superseded scan from replacing the latest results', async () => {
  const root = fixture()
  writeFileSync(join(root, 'card.tsx'), '<p>New</p>')
  const session = setupChanges(root)
  const old = session.scan()
  const latest = session.scan()
  await expect(old).rejects.toMatchObject({ name: 'AbortError' })
  const id = (await latest).items[0]!.id
  session.excludeCopy({ id, excluded: true })
  expect((await session.scan()).items[0]?.excluded).toBe(true)
})

it('rejects a changed directory policy during delivery and keeps partial pages inactive', async () => {
  const root = fixture()
  writeFileSync(join(root, 'app/many.tsx'), '<> ' + '<p>Label</p>'.repeat(405) + '</>')
  const session = setupChanges(root)
  const sizes: number[] = []
  let id = ''
  await expect(
    session.scan({
      page: async (items) => {
        sizes.push(items.length)
        id = items[0]!.id
        if (sizes.length === 1) writeFileSync(join(root, '.i18n-studioignore'), 'app/')
      },
    }),
  ).rejects.toThrow('Scan again')
  expect(() => session.excludeCopy({ id, excluded: true })).toThrow()
  expect((await session.scan()).items).toHaveLength(0)
})

it('streams distinct ordered pages and stops delivery on cancellation', async () => {
  const root = fixture()
  writeFileSync(join(root, 'app/many.tsx'), '<> ' + '<p>Label</p>'.repeat(405) + '</>')
  const session = setupChanges(root)
  const sizes: number[] = []
  const ids: string[] = []
  const signal = new AbortController()
  await expect(
    session.scan({
      signal: signal.signal,
      page: async (items) => {
        sizes.push(items.length)
        signal.abort()
      },
    }),
  ).rejects.toMatchObject({ name: 'AbortError' })
  expect(sizes).toEqual([200])
  sizes.length = 0
  const result = await session.scan({
    page: async (items) => {
      sizes.push(items.length)
      ids.push(...items.map((item) => item.id))
    },
  })
  expect(sizes).toEqual([200, 200, 5])
  expect(ids).toEqual(result.items.map((item) => item.id))
  expect(result.reused).toBe(0)
})

it('resolves an interrupted refactor before starting another setup plan', async () => {
  const root = fixture()
  const { fileReviews } = await import('../refactoring/reviews')
  const reviews = fileReviews(root, stateDirectory(root))
  const path = 'app/layout.tsx'
  const plan = reviews.stage('test', 'Update layout', [{ path, from: layout, to: layout + ' ' }])
  expect(() =>
    plan.apply(() => {
      writeFileSync(join(root, path), layout + ' ')
      throw Error('interrupted')
    }),
  ).toThrow()
  writeFileSync(join(root, path), layout)
  expect(() => setupChanges(root).apply(policy)).toThrow(/File history/)
})

const dynamicSettings = `import { NextConfig } from 'next'
import { join } from 'path'
function cachePath() { return join(__dirname, 'private-cache') }
const { NODE_ENV } = process.env
const nextConfig: NextConfig = {
  assetPrefix: '', logging: { incomingRequests: false },
  allowedDevOrigins: (process.env.HOSTS ?? '').split(',').map(host => host.trim()).filter(Boolean),
  distDir: process.env.TEST ? '.test' : '.next',
  agentRules: process.env.TEST ? false : undefined,
  output: NODE_ENV === 'production' ? 'standalone' : undefined,
  cacheHandler: process.env.CACHE ? cachePath() : undefined,
  outputFileTracingRoot: join(__dirname,'../../'),
  experimental: { optimizePackageImports: ['private-lib'] },
  generateBuildId: async () => { throw Error('Must never run') },
  rewrites: async () => [], headers: async () => []
}
const withBundleAnalyzer = require('@next/bundle-analyzer')({enabled: process.env.ANALYZE === 'true'})
`
it.each(['module.exports =', 'export default'])(
  'preserves %s with an analyzer and dynamic settings through restart and undo',
  (prefix) => {
    const root = liveFixture()
    const file = join(root, 'next.config.ts')
    const original = (dynamicSettings + prefix + ' withBundleAnalyzer(nextConfig);\n').replaceAll(
      '\n',
      '\r\n',
    )
    writeFileSync(file, original)
    const session = setupChanges(root)
    const plan = integrationPlan(session.report, policy)
    expect(plan.files[0]?.action).toBe('Update')
    expect(plan.files[0]?.content).toContain(prefix + ' withNextIntl(')
    expect(plan.files[0]?.content).toContain('- ' + prefix + ' <existing settings>')
    expect(JSON.stringify([session.report, plan])).not.toContain('private-cache')
    session.apply({ ...policy, livePreview: true })
    const updated = readFileSync(file, 'utf8')
    expect(updated).toContain(dynamicSettings.replaceAll('\n', '\r\n'))
    expect(updated).toContain('withBundleAnalyzer(nextConfig);')
    expect(updated).toContain(prefix + ' withNextIntl(')
    expect(updated).toContain('studioRules()')
    expect(setupChanges(root).configured?.livePreview).toBe(true)
    setupChanges(root).undo()
    expect(readFileSync(file, 'utf8')).toBe(original)
  },
)
it.each([
  'module.exports = unknown(nextConfig)',
  'module.exports = withBundleAnalyzer(nextConfig)\nmodule.exports = nextConfig',
  'nextConfig.i18n = {}\nexport default nextConfig',
  'export default () => nextConfig',
])('keeps ambiguous exports manual %s', (last) => {
  const root = fixture()
  writeFileSync(join(root, 'next.config.ts'), dynamicSettings + last)
  expect(() => setupChanges(root).apply(policy)).toThrow()
})

const parallelLayout = `import {Suspense} from 'react'
import Script from 'next/script'
import './globals.css'
const description='Private text'
export function generateMetadata(){return {description}}
export default async function RootLayout({children,modal}:{children:React.ReactNode;modal:React.ReactNode}){
 const analytics=process.env.ANALYTICS
 return <html lang="en" translate="no">{analytics && <Script src={analytics}/>}<body><Providers><Suspense fallback={<div>Loading...</div>}><Header/>{children}{modal}<Footer/></Suspense></Providers></body></html>
}`
it('preserves metadata, scripts and parallel routes when connecting the live provider', () => {
  const root = liveFixture()
  const path = join(root, 'app/layout.tsx')
  writeFileSync(path, parallelLayout)
  const session = setupChanges(root)
  expect(integrationPlan(session.report, policy).files.at(-1)?.action).toBe('Update')
  expect(integrationPlan(session.report, policy).files.at(-1)?.content).toContain(
    '+ <NextIntlClientProvider>',
  )
  session.apply({ ...policy, livePreview: true })
  const updated = readFileSync(path, 'utf8')
  expect(updated).toContain('export function generateMetadata(){return {description}}')
  expect(updated).toContain(
    '<html lang={locale} translate="no">{analytics && <Script src={analytics}/>}<body><NextIntlClientProvider><Providers>',
  )
  expect(updated).toContain(
    '<Header/>{children}{modal}<Footer/></Suspense></Providers></NextIntlClientProvider>',
  )
  expect(setupChanges(root).configured?.livePreview).toBe(true)
  setupChanges(root).undo()
  expect(readFileSync(path, 'utf8')).toBe(parallelLayout)
})
it.each([
  'children,...rest',
  'children,modal: overlay',
  'children,params',
  'children,modal,missing',
])('refuses ambiguous layout bindings %s', (params) => {
  const root = fixture()
  writeFileSync(join(root, 'app/layout.tsx'), parallelLayout.replace('children,modal', params))
  expect(() => setupChanges(root).apply(policy)).toThrow()
})

it('creates only proposed new files after explicit consent and keeps manual steps across restarts', () => {
  const root = fixture()
  const config = join(root, 'next.config.ts')
  const original = 'export default wrap({})'
  writeFileSync(config, original)
  const session = setupChanges(root)
  expect(() => session.apply(policy)).toThrow('Manual setup required')
  expect(() => session.apply({ createOnly: policy, files: [] })).toThrow()
  session.apply({ createOnly: policy })
  expect(session.paths.sort()).toEqual([
    'shared/i18n/en.json',
    'shared/i18n/pl.json',
    'shared/i18n/request.ts',
    'shared/i18n/resolveLanguage.ts',
  ])
  expect(readFileSync(config, 'utf8')).toBe(original)
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(setupChanges(root).verification).toMatchObject({
    manual: { config: false, layout: false },
  })
  setupChanges(root).undo()
  expect(readdirSync(root)).not.toContain('shared')
})
it('blocks partial writes with missing dependencies, stale plans or a supported full setup', () => {
  const root = fixture()
  expect(() => setupChanges(root).apply({ createOnly: policy })).toThrow()
  writeFileSync(join(root, 'next.config.ts'), 'export default wrap({})')
  const session = setupChanges(root)
  writeFileSync(join(root, 'package.json'), JSON.stringify({ dependencies: { next: '16' } }))
  expect(() => session.apply({ createOnly: policy })).toThrow()
  expect(() => setupChanges(root).apply({ createOnly: policy })).toThrow()
  expect(readdirSync(root)).not.toContain('shared')
})

it('allows a single literal in an imported UI label to be reviewed for replacement', async () => {
  const root = fixture()
  writeFileSync(
    join(root, 'app/hero.tsx'),
    "import {Typography} from '@example/ui'\nexport function Hero(){return <Typography>Explore the collection</Typography>}",
  )
  const { items } = await setupChanges(root).scan()
  expect(items.find((item) => item.text === 'Explore the collection')).toMatchObject({
    plain: true,
    canIntroduce: true,
  })
})

it('links the scanned multiline H1 to its exact source occurrence', async () => {
  const root = fixture()
  const source = `import {H1} from '@example/ui'
export function Hero(){
  return <H1 className={styles.heroHeader} sx={{ mb: 2 }}>
            Get Hired Faster
          </H1>
}`
  writeFileSync(join(root, 'app/hero.tsx'), source)
  const { items } = await setupChanges(root).scan()
  expect(items.find((item) => item.text === 'Get Hired Faster')).toMatchObject({
    plain: true,
    canIntroduce: true,
    role: 'Heading',
  })
})

it('reviews one explicitly selected literal in an app-specific component', async () => {
  const root = fixture()
  const file = join(root, 'app/hero.tsx')
  const source = `import {BrandHero} from '@example/ui'
export function Hero(){return <BrandHero>Build your future</BrandHero>}`
  writeFileSync(file, source)
  const session = setupChanges(root)
  session.apply(policy)
  session.keep()
  const { items } = await session.scan()
  const candidate = items.find((item) => item.text === 'Build your future')!
  expect(candidate).toMatchObject({ plain: true, canIntroduce: true })
  const plan = session.reviewCopy({
    ids: [candidate.id],
    locale: 'en',
    key: 'hero.title',
    values: { en: 'Build your future', pl: 'Zbuduj swoją przyszłość' },
  })
  expect(readFileSync(file, 'utf8')).toBe(source)
  session.applyCopy({ token: plan.token })
  expect(readFileSync(file, 'utf8')).toContain("<BrandHero>{t('hero.title')}</BrandHero>")
})

it('recognizes a fully reverted setup after restart and reinitializes without touching restored files', () => {
  const root = fixture()
  setupChanges(root).apply(policy)
  writeFileSync(join(root, 'app/layout.tsx'), layout)
  rmSync(join(root, 'next.config.ts'))
  rmSync(join(root, 'shared'), { recursive: true })
  const session = setupChanges(root)
  expect(session.verification?.restored).toBe(true)
  const revision = session.revision
  session.restart()
  expect(session.revision).not.toBe(revision)
  expect(session.applied).toBe(false)
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(setupChanges(root).applied).toBe(false)
  session.apply(policy)
  expect(session.verification?.restored).toBe(false)
})
it('blocks restart after a partial reset or a new edit after verification', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply(policy)
  writeFileSync(join(root, 'app/layout.tsx'), layout)
  expect(session.verification?.restored).toBe(false)
  expect(() => session.restart()).toThrow()
  rmSync(join(root, 'next.config.ts'))
  rmSync(join(root, 'shared'), { recursive: true })
  expect(session.verification?.restored).toBe(true)
  writeFileSync(join(root, 'next.config.ts'), 'custom')
  expect(() => session.restart()).toThrow()
  expect(readFileSync(join(root, 'next.config.ts'), 'utf8')).toBe('custom')
  expect(setupChanges(root).applied).toBe(true)
})

it('reviews one active regional language across live catalogs and protects undo', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true, features: ['cart'] })
  const manage = languageManager(root, ['en', 'pl'], stateDirectory(root))
  expect(manage.info().reason).toMatch(/setup/i)
  setup.keep()
  const en = join(root, 'shared/i18n/en.json')
  writeFileSync(en, '{"hello":"Hello"}')
  expect(manage.info()).toMatchObject({ defaultLocale: 'pl', reason: null })
  const plan = manage.review('de-AT')
  expect(plan.files.map((file) => file.path)).toEqual(
    expect.arrayContaining([
      'i18n-studio.config.ts',
      'shared/i18n/request.ts',
      'shared/i18n/de-AT.json',
      'features/cart/i18n/de-AT.json',
    ]),
  )
  expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl'])
  expect(() => manage.apply('fake')).toThrow()
  manage.apply(plan.id)
  expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl', 'de-AT'])
  expect(readFileSync(en, 'utf8')).toBe('{"hello":"Hello"}')
  expect(() => manage.finish('undo', 'fake')).toThrow()
  manage.finish('undo', plan.id)
  expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl'])
  const next = manage.review('sv')
  manage.apply(next.id)
  writeFileSync(join(root, 'shared/i18n/sv.json'), '{"hello":"Hej"}')
  expect(() => manage.finish('undo', next.id)).toThrow()
  manage.finish('keep', next.id)
  expect(setupChanges(root).applied).toBe(false)
  expect(setupChanges(root).existing().installation?.defaultLocale).toBe('pl')
  expect(manage.info()).toMatchObject({ defaultLocale: 'pl', added: 'sv' })
  expect(manage.info().reason).toMatch(/restart/i)
})

it('rejects duplicate, invalid and stale additions and never adopts another setup record', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const manage = languageManager(root, ['en', 'pl'], stateDirectory(root))
  for (const code of ['EN', 'en', '../sv', 'zz-ZZ', 'profile', 'de,fr', null])
    expect(() => manage.review(code)).toThrow()
  const plan = manage.review('de')
  const file = join(root, 'shared/i18n/de.json')
  writeFileSync(file, '{"edited":"Ja"}')
  expect(() => manage.apply(plan.id)).toThrow()
  expect(readFileSync(file, 'utf8')).toContain('Ja')
  expect(() => manage.finish('undo', plan.id)).toThrow()
  expect(() => languageManager(root, ['fr'], stateDirectory(root)).review('sv')).toThrow()
})

it('keeps recovery of missing translations separate from language additions', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  rmSync(join(root, 'shared/i18n/pl.json'))
  const manage = languageManager(root, ['en', 'pl'], stateDirectory(root))
  expect(manage.info().reason).toMatch(/missing/i)
  expect(() => manage.review('de')).toThrow()
})

it.each(['always', 'as-needed'])(
  'adds a live %s prefix and verifies the route inventory again at apply',
  (prefix) => {
    const root = liveFixture()
    writeFileSync(join(root, 'app/page.tsx'), pageSource)
    const session = setupChanges(root)
    session.apply({
      migration: session.migration({ ...routing, prefix, livePreview: true, basePath: '/shop' }).id,
    })
    session.keep()
    const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
    const plan = manager.review('de')
    expect(plan.files.map((file) => file.path)).toContain('shared/i18n/routing.ts')
    manager.apply(plan.id)
    expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl', 'de'])
    manager.finish('undo', plan.id)
    const stale = manager.review('de')
    mkdirSync(join(root, 'app/[locale]/de'))
    writeFileSync(join(root, 'app/[locale]/de/page.tsx'), pageSource)
    expect(() => manager.apply(stale.id)).toThrow()
    expect(manager.handle('review', 'de')).toMatchObject({
      id: null,
      steps: expect.arrayContaining([expect.stringContaining('app/[locale]/de/page.tsx')]),
    })
    expect(setupChanges(root).configured?.locales).toEqual(['en', 'pl'])
  },
)

it('identifies custom project conflicts in app catalogs and lists feature destinations', () => {
  const root = liveFixture()
  const directory = join(root, 'src/messages')
  mkdirSync(directory, { recursive: true })
  writeFileSync(join(directory, 'DE.json'), '{"keep":"value"}')
  const manager = languageManager(root, ['en'], stateDirectory(root), {
    directory,
    featureCatalogs: { cart: join(root, 'cart/messages') },
  })
  expect(manager.info().manual).toBe(true)
  const guide = manager.handle('review', 'de')
  expect(guide).toMatchObject({
    id: null,
    steps: expect.arrayContaining([
      expect.stringContaining('src/messages/DE.json'),
      expect.stringContaining('cart/messages/de.json'),
    ]),
  })
  expect(() => manager.apply(null)).toThrow()
  expect(readFileSync(join(directory, 'DE.json'), 'utf8')).toContain('value')
  expect(readdirSync(directory)).toEqual(['DE.json'])
})

it('explains profile storage checks and never offers to overwrite a profile writer', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, strategy: 'profile', livePreview: true })
  session.keep()
  writeFileSync(join(root, 'shared/i18n/saveProfileLocale.ts'), 'custom')
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  expect(manager.handle('review', 'sv')).toMatchObject({
    id: null,
    steps: expect.arrayContaining([expect.stringContaining('saveProfileLocale.ts')]),
  })
  expect(() => manager.apply(null)).toThrow()
})

it('points to mixed rules and keeps the existing default', () => {
  const root = liveFixture()
  mkdirSync(join(root, 'app/projects'), { recursive: true })
  for (const name of ['app/page.tsx', 'app/projects/page.tsx'])
    writeFileSync(join(root, name), pageSource)
  const session = setupChanges(root)
  session.apply({ migration: session.migration({ ...mixed, livePreview: true }).id })
  session.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  expect(manager.info()).toMatchObject({ manual: true, defaultLocale: 'pl' })
  expect(manager.handle('review', 'de')).toMatchObject({
    id: null,
    steps: expect.arrayContaining([expect.stringContaining('routePolicy.ts')]),
  })
})

it('preserves a customized routing module and reports conflicts with public assets', () => {
  const root = liveFixture()
  writeFileSync(join(root, 'app/page.tsx'), pageSource)
  const session = setupChanges(root)
  session.apply({ migration: session.migration({ ...routing, livePreview: true }).id })
  session.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const plan = manager.review('de')
  mkdirSync(join(root, 'public'), { recursive: true })
  writeFileSync(join(root, 'public/de'), 'asset')
  expect(() => manager.apply(plan.id)).toThrow()
  expect(manager.handle('review', 'de')).toMatchObject({
    id: null,
    steps: expect.arrayContaining([expect.stringContaining('public/de')]),
  })
  rmSync(join(root, 'public/de'))
  writeFileSync(join(root, 'shared/i18n/routing.ts'), 'custom')
  expect(manager.handle('review', 'sv')).toMatchObject({
    id: null,
    steps: expect.arrayContaining([expect.stringContaining('shared/i18n/routing.ts')]),
  })
})

it('invalidates an old plan when a feature catalog appears under a different casing', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true, features: ['cart'] })
  session.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const plan = manager.review('sv')
  writeFileSync(join(root, 'features/cart/i18n/SV.json'), '{}')
  expect(() => manager.apply(plan.id)).toThrow()
  expect(manager.handle('review', 'sv')).toMatchObject({
    id: null,
    steps: expect.arrayContaining([expect.stringContaining('features/cart/i18n/SV.json')]),
  })
  expect(readdirSync(join(root, 'shared/i18n'))).not.toContain('sv.json')
})

it.each(['browser', 'url'])(
  'keeps %s drafts out of active locales, archives and restores catalogs',
  (strategy) => {
    const root = liveFixture()
    const session = setupChanges(root)
    if (strategy === 'url') {
      writeFileSync(join(root, 'app/page.tsx'), pageSource)
      session.apply({
        migration: session.migration({ ...routing, livePreview: true, features: ['cart'] }).id,
      })
    } else session.apply({ ...policy, livePreview: true, features: ['cart'] })
    session.keep()
    const open = (codes: string[]) => languageManager(root, codes, stateDirectory(root))
    const request = () => readFileSync(join(root, 'shared/i18n/request.ts'), 'utf8')
    const active = () => setupChanges(root).existing().installation?.locales
    const change = (codes: string[], action: string) => {
      const m = open(codes)
      const plan = m.review({ action, code: 'de' })
      if (action === 'activate')
        expect(plan).toMatchObject({
          readiness: {
            total: 1,
            filled: 1,
            routes:
              strategy === 'url'
                ? { strategy: 'url', prefix: 'as-needed', pages: 1 }
                : { strategy: 'browser' },
          },
        })
      expect(plan.id).toBeTruthy()
      m.apply(plan.id)
      m.finish('keep', plan.id)
    }
    const original = ['en', 'pl']
    const all = [...original, 'de']
    change(original, 'draft')
    expect(active()).toEqual(original)
    expect(setupChanges(root).configured?.locales).toEqual(all)
    expect(open(all).info()).toMatchObject({ drafts: ['de'] })
    expect(request().split('export const preview')[0]).not.toContain('de.json')
    expect(request()).toContain("import('../../features/cart/i18n/de.json')")
    if (strategy === 'url')
      expect(readFileSync(join(root, 'shared/i18n/routing.ts'), 'utf8')).not.toContain('"de"')
    const file = join(root, 'features/cart/i18n/de.json')
    writeFileSync(file, '{"save":"Speichern"}')
    expect(() => open(all).review({ code: 'pl', action: 'archive' })).toThrow()
    change(all, 'activate')
    expect(active()).toEqual(all)
    change(all, 'archive')
    expect(active()).toEqual(original)
    expect(request()).not.toContain('de.json')
    expect(open(original).info()).toMatchObject({ archived: ['de'] })
    expect(() => open(original).review('de')).toThrow()
    change(original, 'activate')
    expect(active()).toEqual(all)
    expect(readFileSync(file, 'utf8')).toContain('Speichern')
  },
)

it('copies a reviewed draft with per-key reviews and rolls back all files together', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true, features: ['cart'] })
  setup.keep()
  const source = join(root, 'shared/i18n/en.json')
  writeFileSync(source, '{"ui":{"home":"Home"}}')
  writeFileSync(join(root, 'features/cart/i18n/en.json'), '{"save":"Save"}')
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const input = { action: 'draft', code: 'sv', copyFrom: 'en' }
  const stale = manager.review(input)
  writeFileSync(source, '{"ui":{"home":"Start"}}')
  expect(() => manager.apply(stale.id)).toThrow()
  const plan = manager.review(input)
  manager.apply(plan.id)
  const meta = join(root, 'i18n-studio.metadata.json')
  const reviews = JSON.parse(readFileSync(meta, 'utf8')).reviews
  expect(reviews['ui.home'].sv.status).toBe('Needs review')
  expect(reviews['cart.save'].sv.status).toBe('Needs review')
  expect(readFileSync(join(root, 'shared/i18n/sv.json'), 'utf8')).toContain('Start')
  setupChanges(root).undo()
  expect(readdirSync(root)).not.toContain('i18n-studio.metadata.json')
  expect(readdirSync(join(root, 'features/cart/i18n'))).not.toContain('sv.json')
})

it('rejects activation after a draft edit and preserves existing review metadata on undo', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const source = join(root, 'shared/i18n/en.json')
  writeFileSync(source, '{"home":"Home"}')
  const meta = join(root, 'i18n-studio.metadata.json')
  const original =
    '{"version":1,"messages":{},"reviews":{"home":{"en":{"hash":"old","status":"Approved"}}},"glossary":{}}'
  writeFileSync(meta, original)
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const input = { action: 'draft', code: 'sv', copyFrom: 'en' }
  const first = manager.review(input)
  writeFileSync(meta, original + '\n')
  expect(() => manager.apply(first.id)).toThrow()
  const second = manager.review(input)
  manager.apply(second.id)
  manager.finish('undo', second.id)
  expect(readFileSync(meta, 'utf8')).toBe(original + '\n')
  const draft = manager.review(input)
  manager.apply(draft.id)
  manager.finish('keep', draft.id)
  const fresh = languageManager(root, ['en', 'pl', 'sv'], stateDirectory(root))
  const plan = fresh.review({ action: 'activate', code: 'sv' })
  writeFileSync(join(root, 'shared/i18n/sv.json'), '{"home":"Hem"}')
  expect(() => fresh.apply(plan.id)).toThrow()
})

it('stops a conflicting draft without suggesting public registration or accepting a stale token', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const plan = manager.review({ action: 'draft', code: 'de' })
  writeFileSync(join(root, 'shared/i18n/SV.json'), '{}')
  expect(() => manager.handle('review', { action: 'draft', code: 'sv' })).toThrow(/SV.json/)
  expect(() => manager.apply(plan.id)).toThrow()
  expect(() => manager.review({ code: 'de', action: 'draft', copyFrom: '../en' })).toThrow()
  expect(() => manager.review({ code: 'de', action: 'activate' })).toThrow()
})

it.each(['browser', 'url', 'profile'])(
  'reviews, restores and clears transitive %s message fallbacks',
  (strategy) => {
    const root = liveFixture()
    const session = setupChanges(root)
    const locales = ['en', 'de', 'de-AT']
    const settings = { locales, defaultLocale: 'en', livePreview: true, features: ['cart'] }
    if (strategy === 'url') {
      writeFileSync(join(root, 'app/page.tsx'), pageSource)
      session.apply({ migration: session.migration({ ...routing, ...settings }).id })
    } else session.apply({ ...settings, strategy })
    session.keep()
    const open = () => languageManager(root, locales, stateDirectory(root))
    const request = () => readFileSync(join(root, 'shared/i18n/request.ts'), 'utf8')
    const original = request()
    function save(changes: Record<string, string | null>) {
      const manager = open()
      const plan = manager.review({ action: 'fallback', changes })
      expect(plan.files.map((file) => file.path).sort()).toEqual([
        'i18n-studio.config.ts',
        'shared/i18n/request.ts',
      ])
      manager.apply(plan.id)
      manager.finish('keep', plan.id)
    }
    save({ de: 'en', 'de-AT': 'de' })
    expect(open().info()).toMatchObject({ fallbacks: { de: 'en', 'de-AT': 'de' } })
    expect(request()).toContain('fallbackMessages')
    expect(() => open().review({ action: 'fallback', changes: { en: 'de-AT' } })).toThrow(/cycle/i)
    expect(() => open().review({ action: 'fallback', changes: { de: 'xx' } })).toThrow()
    expect(() => open().review({ action: 'archive', code: 'de' })).toThrow(/fallback/i)
    const manager = open()
    const plan = manager.review({ action: 'fallback', changes: { 'de-AT': null } })
    manager.apply(plan.id)
    setupChanges(root).undo()
    expect(open().info().fallbacks).toEqual({ de: 'en', 'de-AT': 'de' })
    save({ 'de-AT': null, de: null })
    expect(request()).toBe(original)
  },
)

it('allows draft previews to inherit active messages but never exposes drafts as targets', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const create = manager.review({ action: 'draft', code: 'sv' })
  manager.apply(create.id)
  manager.finish('keep', create.id)
  const next = languageManager(root, ['en', 'pl', 'sv'], stateDirectory(root))
  expect(() => next.review({ action: 'fallback', changes: { pl: 'sv' } })).toThrow()
  const plan = next.review({ action: 'fallback', changes: { sv: 'en' } })
  next.apply(plan.id)
  next.finish('keep', plan.id)
  expect(setupChanges(root).existing().installation?.locales).toEqual(['en', 'pl'])
  expect(setupChanges(root).existing().installation?.fallbacks).toEqual({ sv: 'en' })
})

it('reviews active catalogs and features before activation and rechecks approvals and source text', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true, features: ['cart'] })
  setup.keep()
  const source = join(root, 'shared/i18n/en.json')
  writeFileSync(
    source,
    JSON.stringify({
      name: 'Hi {name}',
      tag: '<b>Buy</b>',
      title: 'Shop',
      empty: 'Empty',
      bad: 'Valid',
      absent: 'Missing',
    }),
  )
  writeFileSync(join(root, 'features/cart/i18n/en.json'), '{"save":"Save"}')
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const add = manager.review({ action: 'draft', code: 'sv', copyFrom: 'en' })
  manager.apply(add.id)
  manager.finish('keep', add.id)
  writeFileSync(
    join(root, 'shared/i18n/sv.json'),
    JSON.stringify({
      name: 'Hej {user}',
      tag: 'Köp',
      title: 'Butik',
      empty: '  ',
      bad: '{bad',
      extra: 'Nytt',
    }),
  )
  const fresh = languageManager(root, ['en', 'pl', 'sv'], stateDirectory(root))
  const input = { action: 'activate', code: 'sv' }
  const plan = fresh.review(input)
  expect(plan).toMatchObject({
    readiness: {
      total: 8,
      filled: 6,
      approved: 0,
      routes: { strategy: 'browser' },
      issues: {
        missing: [{ key: 'absent' }, { key: 'empty' }],
        icu: [{ key: 'bad' }],
        mismatches: [{ key: 'name' }, { key: 'tag' }],
        unreviewed: [{ key: 'extra' }],
        needsReview: expect.arrayContaining([{ key: 'cart.save' }, { key: 'title' }]),
      },
    },
  })
  writeFileSync(source, readFileSync(source, 'utf8').replace('Shop', 'Store'))
  expect(() => fresh.apply(plan.id)).toThrow()
  const next = fresh.review(input)
  const file = join(root, 'i18n-studio.metadata.json')
  const data = JSON.parse(readFileSync(file, 'utf8'))
  delete data.reviews.title.sv
  writeFileSync(file, JSON.stringify(data))
  expect(() => fresh.apply(next.id)).toThrow()
  expect(fresh.info().drafts).toEqual(['sv'])
})
it('includes an explicit empty readiness report on direct additions and counts only active keys', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  expect(manager.review('sv')).toMatchObject({ readiness: { filled: 0, total: 0 } })
  const draft = manager.review({ action: 'draft', code: 'sv' })
  manager.apply(draft.id)
  manager.finish('keep', draft.id)
  writeFileSync(join(root, 'shared/i18n/sv.json'), '{"draftOnly":"Hej"}')
  writeFileSync(join(root, 'shared/i18n/en.json'), '{"active":"Hello"}')
  const fresh = languageManager(root, ['en', 'pl', 'sv'], stateDirectory(root))
  expect(fresh.review('fr')).toMatchObject({
    readiness: { filled: 0, total: 1, issues: { missing: [{ key: 'active' }] } },
  })
})
it('reports profile drafts using direct approvals and excludes fallback-only messages', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, strategy: 'profile', livePreview: true })
  setup.keep()
  const source = join(root, 'shared/i18n/en.json')
  writeFileSync(source, '{"pay":"Pay","title":"Shop"}')
  const first = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const add = first.review({ action: 'draft', code: 'sv' })
  first.apply(add.id)
  first.finish('keep', add.id)
  const open = () => languageManager(root, ['en', 'pl', 'sv'], stateDirectory(root))
  const manager = open()
  const links = manager.review({ action: 'fallback', changes: { sv: 'en' } })
  manager.apply(links.id)
  manager.finish('keep', links.id)
  writeFileSync(join(root, 'shared/i18n/sv.json'), '{"pay":"Betala"}')
  const store = metadataStore(root, { locale: 'en', read: () => 'Pay' })
  const session = store.read('pay', 'sv', 'Betala')
  store.save('pay', 'sv', 'Betala', { ...session.value, review: 'Approved' }, session.revision)
  const review = () => open().review({ action: 'activate', code: 'sv' })
  expect(review()).toMatchObject({
    readiness: {
      total: 2,
      filled: 1,
      approved: 1,
      issues: { missing: [{ key: 'title' }] },
      routes: { strategy: 'profile' },
    },
  })
  writeFileSync(source, '{"pay":"Pay now","title":"Shop"}')
  expect(review()).toMatchObject({
    readiness: { approved: 0, issues: { needsReview: [{ key: 'pay', detail: 'Source changed' }] } },
  })
})

it('includes generated media fallbacks in language review and undo and protects custom links', () => {
  const root = liveFixture()
  const session = setupChanges(root)
  session.apply({ ...policy, livePreview: true })
  session.keep()
  const media = join(root, 'shared/i18n/media')
  mkdirSync(media)
  const path = join(media, 'fallbacks.json')
  writeFileSync(path, '{}\n')
  writeFileSync(join(media, 'manifest.json'), '{}')
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const input = { action: 'fallback', changes: { pl: 'en' } } as const
  const plan = manager.review(input)
  expect(plan.files.map((file) => file.path)).toContain('shared/i18n/media/fallbacks.json')
  manager.apply(plan.id)
  expect(JSON.parse(readFileSync(path, 'utf8'))).toEqual({ pl: 'en' })
  setupChanges(root).undo()
  expect(readFileSync(path, 'utf8')).toBe('{}\n')
  writeFileSync(path, '{"en":"pl"}')
  expect(() => languageManager(root, ['en', 'pl'], stateDirectory(root)).review(input)).toThrow(
    /fallbacks.json/,
  )
})

it('does not adopt an unrelated fallback file and preserves archived media variants', () => {
  const root = liveFixture()
  const setup = setupChanges(root)
  setup.apply({ ...policy, livePreview: true })
  setup.keep()
  const media = join(root, 'shared/i18n/media')
  mkdirSync(media)
  const path = join(media, 'fallbacks.json')
  writeFileSync(path, '{}\n')
  const manager = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const add = manager.review({ action: 'fallback', changes: { en: 'pl' } })
  expect(add.files.map((file) => file.path)).not.toContain('shared/i18n/media/fallbacks.json')
  const source = '{"logo":{"type":"image","variants":{"en":"/logo.png"}}}'
  writeFileSync(join(media, 'manifest.json'), source)
  const next = manager.review({ action: 'fallback', changes: { en: 'pl' } })
  manager.apply(next.id)
  manager.finish('keep', next.id)
  const archive = languageManager(root, ['en', 'pl'], stateDirectory(root))
  const review = archive.review({ action: 'archive', code: 'en' })
  archive.apply(review.id)
  expect(readFileSync(path, 'utf8')).toBe('{}\n')
  expect(readFileSync(join(media, 'manifest.json'), 'utf8')).toBe(source)
})

it('suggests project agents without writing and recovers skills with setup after restart', () => {
  const root = fixture()
  mkdirSync(join(root, '.codex'))
  const before = readdirSync(root, { recursive: true })
  const session = setupChanges(root)
  expect(session.agents([]).suggested).toEqual(['codex'])
  const plan = session.agents(['codex', 'copilot'])
  const entry = '.agents/skills/i18n-studio-audit/SKILL.md'
  expect(plan.files.map((file) => file.path)).toContain(entry)
  expect(readdirSync(root, { recursive: true })).toEqual(before)
  expect(() => session.apply({ setup: policy, skills: 'unknown' })).toThrow()
  session.apply({ setup: policy, skills: plan.id })
  expect(readFileSync(join(root, entry), 'utf8')).toContain('i18n-studio-audit')
  const restarted = setupChanges(root)
  expect(restarted.paths).toContain(entry)
  restarted.undo()
  expect(readdirSync(root, { recursive: true })).toEqual(before)
})
it('blocks changed skill previews without applying setup and allows skipping conflicts', () => {
  const root = fixture()
  const session = setupChanges(root)
  const plan = session.agents(['claude'])
  const dir = join(root, '.claude/skills/i18n-studio-audit')
  mkdirSync(dir, { recursive: true })
  writeFileSync(join(dir, 'SKILL.md'), 'custom')
  expect(() => session.apply({ setup: policy, skills: plan.id })).toThrow()
  expect(readFileSync(join(root, 'app/layout.tsx'), 'utf8')).toBe(layout)
  expect(() => session.agents(['claude'])).toThrow()
  session.apply(policy)
  session.undo()
  expect(readFileSync(join(dir, 'SKILL.md'), 'utf8')).toBe('custom')
})
it('keeps already installed agent files through a second setup and undo', () => {
  const root = fixture()
  const session = setupChanges(root)
  session.apply({ setup: policy, skills: session.agents(['copilot']).id })
  session.keep()
  const fresh = fixture()
  for (const dir of ['.github', '.i18n-studio']) renameSync(join(root, dir), join(fresh, dir))
  const other = setupChanges(fresh)
  expect(other.agents(['copilot']).files).toEqual([])
  const plan = other.agents(['codex'])
  expect(plan.files.some((f) => f.to === undefined)).toBe(true)
  other.apply({ setup: policy, skills: plan.id })
  const restarted = setupChanges(fresh)
  expect(restarted.paths).toContain('.github/skills/i18n-studio-audit/SKILL.md')
  restarted.undo()
  expect(restarted.agents(['copilot']).files).toEqual([])
  expect(readdirSync(fresh)).not.toContain('.agents')
})
it('never relocates existing skills in create-only mode', () => {
  const root = fixture()
  const initial = setupChanges(root)
  initial.apply({ setup: policy, skills: initial.agents(['copilot']).id })
  initial.keep()
  const fresh = fixture()
  for (const dir of ['.github', '.i18n-studio']) renameSync(join(root, dir), join(fresh, dir))
  writeFileSync(join(fresh, 'next.config.ts'), 'export default wrap({})')
  const session = setupChanges(fresh)
  expect(() =>
    session.apply({ setup: { createOnly: policy }, skills: session.agents(['codex']).id }),
  ).toThrow(/existing agent/)
})
it('keeps a reviewed selection valid when another tab requests suggestions', () => {
  const root = fixture()
  const session = setupChanges(root)
  const { id } = session.agents(['codex'])
  session.agents([])
  session.apply({ setup: policy, skills: id })
  session.undo()
})

const reactInput = {
  locales: ['en', 'pl'],
  paths: ['/products/42'],
  manual: [{ name: 'Cart', path: '/cart?empty=true' }],
}
const main =
  "import { createRoot } from 'react-dom/client'\ncreateRoot(document.getElementById('root')!).render(<App />)\n"
const vite =
  "import {defineConfig} from 'vite'\nexport default defineConfig({ plugins: [react()] })\n"
function reactFixture(extra: Record<string, string> = {}) {
  const root = fixture()
  mkdirSync(join(root, 'src'))
  writeFileSync(
    join(root, 'package.json'),
    JSON.stringify({
      dependencies: {
        react: '^19',
        'react-dom': '19',
        vite: '^8',
        'dev-i18n-studio': '1.7.0',
        'use-intl': '^4',
        ...extra,
      },
    }),
  )
  writeFileSync(join(root, 'src/main.tsx'), main)
  writeFileSync(
    join(root, 'src/routes.tsx'),
    "import {useRoutes} from 'react-router'; useRoutes([{path:'/products/:id'}])",
  )
  writeFileSync(join(root, 'vite.config.ts'), vite)
  return root
}
it('reviews React files without writing and recovers after restarting init', async () => {
  const root = reactFixture({ next: '16' })
  const session = setupChanges(root)
  expect((await session.reactRoutes()).reactPatterns).toEqual(['/products/:id'])
  const review = await session.reactReview(reactInput)
  expect(readFileSync(join(root, 'src/main.tsx'), 'utf8')).toBe(main)
  session.apply({ react: review.id })
  const read = (file: string) => readFileSync(join(root, file), 'utf8')
  expect(read('src/main.tsx')).toContain('<StudioLanguages><App /></StudioLanguages>')
  expect(read('vite.config.ts')).toContain('[studioVite(), react()]')
  expect(read('i18n-studio.config.ts')).toContain('/products/42')
  expect(read('i18n-studio.config.ts')).toContain('/cart?empty=true')
  expect(read('src/shared/i18n/pl.json')).toBe('{}\n')
  const restored = setupChanges(root)
  expect(restored.verification).toMatchObject({ declared: true, runtime: 'use-intl' })
  const edited = read('src/main.tsx')
  writeFileSync(join(root, 'src/main.tsx'), '// later edit')
  expect(() => restored.undo()).toThrow()
  expect(read('src/shared/i18n/pl.json')).toBe('{}\n')
  writeFileSync(join(root, 'src/main.tsx'), edited)
  restored.undo()
  expect(read('src/main.tsx')).toBe(main)
  expect(read('vite.config.ts')).toBe(vite)
  expect(readdirSync(join(root, 'src'))).toEqual(['main.tsx', 'routes.tsx'])
})
it('refuses stale React reviews, unsafe paths and conflicting runtimes', async () => {
  const root = reactFixture()
  const session = setupChanges(root)
  await expect(session.reactReview({ ...reactInput, paths: ['/missing'] })).rejects.toThrow()
  await expect(
    session.reactReview({ ...reactInput, manual: [{ name: 'Bad', path: '//remote' }] }),
  ).rejects.toThrow()
  const review = await session.reactReview(reactInput)
  writeFileSync(join(root, 'src/main.tsx'), main + '// edited')
  expect(() => session.apply({ react: review.id })).toThrow()
  expect(readdirSync(root)).not.toContain('i18n-studio.config.ts')
  for (const extra of [{ 'react-intl': '7' }, { 'use-intl': '3' }]) {
    await expect(setupChanges(reactFixture(extra)).reactReview(reactInput)).rejects.toThrow()
  }
})

it('blocks invalid React entry points and preserves existing catalogs for connection', async () => {
  const root = reactFixture()
  writeFileSync(join(root, 'src/main.tsx'), main + 'const broken = (')
  await expect(setupChanges(root).reactReview(reactInput)).rejects.toThrow('src/main.tsx')
  writeFileSync(join(root, 'src/main.tsx'), main)
  mkdirSync(join(root, 'messages'))
  writeFileSync(join(root, 'messages/en.json'), '{"title":"Shop"}')
  const session = setupChanges(root)
  expect(session.existing().catalogs).toContainEqual({ directory: 'messages', locales: ['en'] })
  await expect(session.reactReview(reactInput)).rejects.toThrow('Check existing setup')
  expect(readFileSync(join(root, 'messages/en.json'), 'utf8')).toBe('{"title":"Shop"}')
})
