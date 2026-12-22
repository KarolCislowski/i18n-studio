import { expect, it } from 'vitest'
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, symlinkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanWithCatalog } from './setup/scanWithCatalog'
import { inspectSource, prepareSource } from './source'
import { prepareBatch } from './setup/copyBatch'
import instrument from '../../../packages/cli/src/loader'

it.each(['yarn', 'pnpm'])(
  'limits scans, markers and writes to explicitly enabled %s workspaces',
  async (tool) => {
    const mono = mkdtempSync(join(tmpdir(), 'studio-mono-'))
    try {
      const root = join(mono, 'apps/main')
      const ui = join(mono, 'packages/ui')
      const file = join(ui, 'Nav.tsx')
      for (const dir of [root, ui, join(mono, 'packages/other')]) {
        mkdirSync(dir, { recursive: true })
        writeFileSync(
          join(dir, 'package.json'),
          JSON.stringify({ name: '@demo/' + dir.split('/').pop() }),
        )
      }
      symlinkSync(ui, join(mono, 'packages/link'), 'dir')
      if (tool === 'pnpm')
        writeFileSync(
          join(mono, 'pnpm-workspace.yaml'),
          "packages:\n  - 'apps/*'\n  - 'packages/*'\n",
        )
      else
        writeFileSync(
          join(mono, 'package.json'),
          JSON.stringify({ workspaces: { packages: ['apps/*', 'packages/*'] } }),
        )
      const original = 'export const Nav = () => <a>Home</a>'
      writeFileSync(file, original)
      writeFileSync(join(mono, 'packages/other/Nav.tsx'), original)
      const scan = () =>
        scanWithCatalog(root, ['en'], null, new Map(), new AbortController().signal)
      expect((await scan()).report.items).toHaveLength(0)
      writeFileSync(
        join(root, 'i18n-studio.workspaces.json'),
        JSON.stringify({ packages: ['packages/ui'] }),
      )
      const found = await scan()
      expect(found.report.workspacePaths).toEqual(['packages/ui'])
      expect(found.report.items).toHaveLength(1)
      const candidate = found.candidate(found.report.items[0]!.id)
      expect(candidate.location.path).toBe('@workspace/packages/ui/Nav.tsx')
      const code = instrument.call(
        {
          resourcePath: file,
          getOptions: () => ({ root, workspaces: [{ path: 'packages/ui', directory: ui }] }),
        },
        original,
      )
      expect(code).toContain(candidate.location.path)
      expect(inspectSource(root, candidate.location).component).toBe('a')
      const plan = prepareSource(root, candidate.location, 'nav.home', true)
      expect(() =>
        plan.apply(() => {
          throw Error('catalog failed')
        }),
      ).toThrow('catalog failed')
      expect(readFileSync(file, 'utf8')).toBe(original)
      const batch = prepareBatch(root, [{ ...candidate.location, id: 'nav' }], 'nav.home')
      batch.apply(() => {})
      expect(readFileSync(file, 'utf8')).toBe(
        "import { useTranslations } from 'next-intl'\nexport const Nav = () => {\n  const t = useTranslations()\n  return <a>{t('nav.home')}</a>\n}",
      )
      writeFileSync(file, original)
      writeFileSync(join(root, 'i18n-studio.workspaces.json'), '{"packages":[]}')
      expect(() => plan.apply(() => {})).toThrow()
      expect(() => inspectSource(root, candidate.location)).toThrow()
      expect(() => found.candidate(found.report.items[0]!.id)).toThrow()
      expect(readFileSync(file, 'utf8')).toBe(original)
    } finally {
      rmSync(mono, { recursive: true, force: true })
    }
  },
)

it('rejects undeclared, excluded and linked workspace paths and stale settings', async () => {
  const { workspaceSettings, sourceTarget } = await import('./workspaces')
  const mono = mkdtempSync(join(tmpdir(), 'studio-settings-'))
  try {
    const root = join(mono, 'apps/site')
    writeFileSync(
      join(mono, 'package.json'),
      JSON.stringify({ workspaces: ['apps/*', 'packages/*', '!packages/private'] }),
    )
    for (const path of ['apps/site', 'packages/private', 'packages/ui', 'unlisted']) {
      mkdirSync(join(mono, path), { recursive: true })
      writeFileSync(join(mono, path, 'package.json'), JSON.stringify({ name: path }))
    }
    symlinkSync(join(mono, 'unlisted'), join(mono, 'packages/link'), 'dir')
    const { entries, revision } = workspaceSettings(root, {})
    expect(entries).toEqual([{ name: 'packages/ui', path: 'packages/ui' }])
    for (const path of [
      'packages/private',
      'packages/link',
      'apps/site',
      '../ui',
      'unlisted',
      '/tmp',
    ]) {
      expect(() => workspaceSettings(root, { revision, selected: [path] })).toThrow()
    }
    workspaceSettings(root, { revision, selected: ['packages/ui'] })
    expect(() => workspaceSettings(root, { revision, selected: [] })).toThrow()
    for (const path of [
      '../private/Nav.tsx',
      'node_modules/Nav.tsx',
      '../Nav.tsx',
      'package.json',
    ]) {
      expect(() => sourceTarget(root, '@workspace/packages/ui/' + path)).toThrow()
    }
  } finally {
    rmSync(mono, { recursive: true, force: true })
  }
})
