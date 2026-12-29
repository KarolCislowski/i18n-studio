import { enabledWorkspaces, workspacePrefix } from '../workspaces'
import { setImmediate as yieldTurn } from 'node:timers/promises'
import type { ScanProgress } from './scanSession'
import { scanExclusions } from './scanExclusions'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { projectFile } from './fileChanges'

const excluded = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  'out',
  'vendor',
  'public',
  'generated',
  '__tests__',
  'tests',
  'fixtures',
  'storybook-static',
])
export type FileIndex<T> = Map<string, { revision: string; found: T[]; analysisKey?: string }>
export async function scanSources<T>(
  root: string,
  index: FileIndex<T>,
  signal: AbortSignal,
  analyze: (path: string, source: string) => T[],
  collect: (item: T, path: string, revision: string) => boolean,
  progress?: (value: ScanProgress) => void,
  includeStyles = false,
  analysisKey = '',
) {
  const { ignored, check } = scanExclusions(root)
  const visited = new Set<string>()
  let matches = 0
  let reused = 0,
    ignoredDirectories = 0
  let scanned = 0,
    skipped = 0,
    steps = 0
  async function checkpoint() {
    signal.throwIfAborted()
    progress?.({ scanned, matches })
    await yieldTurn()
    signal.throwIfAborted()
  }
  const workspaces = enabledWorkspaces(root)
  async function walk(base: string, prefix: string, folder: string, depth: number): Promise<void> {
    const entries = readdirSync(folder ? projectFile(base, folder) : base, { withFileTypes: true })
    for (const entry of entries) {
      if (++steps % 32 === 0) await checkpoint()
      const name = entry.name
      if (name.startsWith('.') || excluded.has(name) || /[\\:]/.test(name)) continue
      if (!folder && name === '@workspace') continue
      const local = folder ? folder + '/' + name : name
      const path = prefix + local
      try {
        if (entry.isDirectory()) {
          if (ignored.has(path)) {
            ignoredDirectories++
            continue
          }
          if (depth < 15) await walk(base, prefix, local, depth + 1)
          else skipped++
          continue
        }
        if (
          !entry.isFile() ||
          (!/[.][jt]sx?$/.test(name) && !(includeStyles && /\.s?css$/i.test(name))) ||
          /\.(d|spec|test|stories|generated|min)\.[jt]sx?$/.test(name)
        )
          continue
        const file = projectFile(base, local)
        const stat = lstatSync(file)
        if (stat.size > 256 * 1024 || stat.nlink !== 1 || !stat.isFile()) {
          skipped++
          continue
        }
        const source = readFileSync(file, 'utf8')
        const revision = createHash('sha256').update(source).digest('hex')
        const cached = index.get(path)
        const hit = cached?.revision === revision && cached.analysisKey === analysisKey
        const found = hit ? cached.found : analyze(path, source)
        if (hit) reused++
        visited.add(path)
        if (!hit) index.set(path, { revision, found, analysisKey })
        scanned++
        for (const item of found) {
          if (++steps % 256 === 0) await checkpoint()
          if (collect(item, path, revision)) matches++
          else skipped++
        }
      } catch {
        signal.throwIfAborted()
        skipped++
      }
    }
  }
  await checkpoint()
  await walk(root, '', '', 0)
  for (const entry of workspaces) {
    const prefix = workspacePrefix + entry.path + '/'
    if (ignored.has(prefix.slice(0, -1))) ignoredDirectories++
    else await walk(entry.directory, prefix, '', 0)
  }
  function verifyScope() {
    check()
    if (JSON.stringify(workspaces) !== JSON.stringify(enabledWorkspaces(root)))
      throw Error('Shared packages changed. Scan again.')
  }
  await checkpoint()
  verifyScope()
  for (const path of index.keys()) if (!visited.has(path)) index.delete(path)
  return {
    scanned,
    workspacePaths: workspaces.map((entry) => entry.path),
    skipped,
    reused,
    ignoredDirectories,
    checkExclusions: verifyScope,
  }
}
