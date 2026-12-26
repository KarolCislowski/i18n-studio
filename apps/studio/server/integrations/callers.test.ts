import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setupChanges } from '../setup/changes'
import { usageScanner } from '../keyUsage/report'
import { healthCommand } from '../health/commands'
import { loaders } from './loaders'

vi.mock('../setup/routes', async (original) => {
  const routes = await original<typeof import('../setup/routes')>()
  return {
    ...routes,
    nextFramework: {
      scanRoutes: () => ({ app: 'app', files: ['app/virtual/page.tsx'], warnings: [] }),
    },
  }
})
vi.mock('../project', () => ({
  loadProject: async (directory: string) => ({
    directory,
    client: { languages: { en: 'English' } },
  }),
}))

let root: string
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'studio-callers-'))
})
afterEach(() => {
  vi.restoreAllMocks()
  rmSync(root, { recursive: true, force: true })
})

it('uses the framework inventory for setup view discovery', () => {
  mkdirSync(join(root, 'app'))
  writeFileSync(join(root, 'package.json'), '{}')
  const session = setupChanges(root, join(root, 'state'))
  expect(session.routes().files).toEqual(['app/virtual/page.tsx'])
})

it('loads the runtime once per usage scan and keeps direct and dynamic references', async () => {
  const load = vi.spyOn(loaders, 'runtime')
  const scan = usageScanner(root, ['en'], () => [])
  const code =
    "import {useTranslations} from 'next-intl'; function Page(){const t=useTranslations('nav');return [t('home'),t(key)]}"
  for (const name of ['One', 'Two']) writeFileSync(join(root, name + '.tsx'), code)
  expect(load).not.toHaveBeenCalled()
  const report = await scan(new AbortController().signal)
  expect(report.keys.find((row) => row.key === 'nav.home')?.uses).toHaveLength(2)
  expect(report.dynamic).toHaveLength(2)
  expect(load).toHaveBeenCalledOnce()
})

it('uses the catalog reader for project diagnostics', async () => {
  writeFileSync(join(root, 'i18n-studio.config.ts'), '')
  writeFileSync(join(root, 'en.json'), '{"home":"Home"}')
  const load = vi.spyOn(loaders, 'storage')
  const log = vi.spyOn(console, 'log').mockImplementation(() => {})
  await healthCommand(root, ['doctor'])
  expect(log).toHaveBeenCalledWith(expect.stringContaining('1 keys'))
  expect(load).toHaveBeenCalledOnce()
})
