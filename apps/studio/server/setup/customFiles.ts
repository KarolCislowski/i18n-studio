import { parse, parser } from './sourceEdits'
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
    const config = path === 'next.config.ts'
    if (config) {
      const offset = configExport(source)
      if (offset !== undefined)
        return {
          hash: fingerprint(source),
          commonJS: source.startsWith('module.exports =', offset),
        }
    } else if (mergeLayout(source, 'plain', false)) return { hash: fingerprint(source) }
    const file = parse(source, path)
    const ts = parser()
    const client =
      !config &&
      file.statements.find(
        (row) =>
          ts.isExpressionStatement(row) &&
          ts.isStringLiteral(row.expression) &&
          row.expression.text === 'use client',
      )
    const node = client || file.statements.at(-1)
    const line = file.getLineAndCharacterOfPosition(node?.getStart() ?? 0).line + 1
    const reason = config
      ? 'Studio could not identify a supported settings object and export. Check for custom plugins, conflicting options or multiple exports.'
      : client
        ? 'This is a client component. Resolve the locale in a server layout and move client logic into a child component.'
        : 'Check the default server layout for typed children, one HTML body and one use of each slot.'
    return { issue: path + ':' + line + ' — ' + reason }
  } catch {
    return {
      issue:
        path +
        ' — Check TypeScript availability, syntax and file access. Studio requires a regular UTF-8 file up to 64 KiB.',
    }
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
    if (mode !== 'plain' && configExport(config.from, false) === undefined)
      throw new UnsupportedLayout('Keep dynamic settings and integrate URL routing manually.')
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
