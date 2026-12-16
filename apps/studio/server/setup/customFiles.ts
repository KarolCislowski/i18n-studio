import { nextConfigSource } from '../../src/features/setup-wizard/integrationPlan'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { configExport, mergeConfig } from './customConfig'
import { mergeLayout } from './customLayout'
import type { ProjectReport } from './analyze'
import type { Change } from './recovery'

function read(root: string, path: string) {
  const name = join(root, path)
  const stat = lstatSync(name)
  if (!stat.isFile() || stat.nlink !== 1 || stat.size > 65536) throw Error('Unsupported setup file')
  return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(name))
}
function fingerprint(source: string) {
  return createHash('sha256').update(source).digest('hex')
}
export function customFile(root: string, path: string) {
  try {
    const source = read(root, path)
    if (
      path === 'next.config.ts'
        ? configExport(source) !== undefined
        : mergeLayout(source, 'plain', false)
    )
      return fingerprint(source)
  } catch {
    // Missing TypeScript, unsupported files and parse errors require manual integration.
  }
}

export class UnsupportedLayout extends Error {}
export function applyCustomFiles(
  root: string,
  report: ProjectReport,
  changes: Change[],
  mode: 'plain' | 'mixed' | 'prefix',
  live = false,
) {
  const { layout, customConfig, customLayout } = report.integration
  function original(path: string, hash: string) {
    const source = read(root, path)
    if (fingerprint(source) !== hash) throw Error('Setup source changed')
    return source
  }
  if (customConfig) {
    const config = changes.find((row) => row.path === 'next.config.ts')!
    config.from = original(config.path, customConfig)
    const directory = layout?.startsWith('src/') ? 'src/shared/i18n' : 'shared/i18n'
    config.to = mergeConfig(
      config.from,
      mode === 'plain' ? nextConfigSource(directory, live) : config.to!,
    )
  }
  if (customLayout && layout) {
    const from = changes.find((row) => row.path === layout)!
    const to =
      mode === 'prefix'
        ? changes.find((row) => row.path === layout.replace('layout.tsx', '[locale]/layout.tsx'))!
        : from
    from.from = original(layout, customLayout)
    to.to = mergeLayout(from.from, mode, live)
    if (!to.to)
      throw new UnsupportedLayout(
        'Review the root layout and move its relative references manually.',
      )
  }
}
