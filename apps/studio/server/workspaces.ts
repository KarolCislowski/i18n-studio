import { createHash, randomUUID } from 'node:crypto'
import {
  lstatSync,
  readFileSync,
  readdirSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { dirname, join, relative, sep, matchesGlob } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'

const settings = 'i18n-studio.workspaces.json'
const invalid = () =>
  new CatalogError(
    'Check ' + settings + ' and the workspace declarations. Reload settings before saving.',
  )
function read(file: string) {
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (!info) return
  if (!info.isFile() || info.nlink !== 1 || info.size > 1024 * 1024) throw invalid()
  return readFileSync(file, 'utf8')
}
function patterns(dir: string): string[] {
  const yaml = read(join(dir, 'pnpm-workspace.yaml'))
  if (yaml) {
    const lines = yaml.split(/\r?\n/)
    const start = lines.findIndex((line) => /^packages:\s*(#.*)?$/.test(line))
    if (start >= 0) {
      const list: string[] = []
      for (const line of lines.slice(start + 1)) {
        if (/^\s*(#.*)?$/.test(line)) continue
        const item = line.match(/^\s*-\s+['"]?([^'"\s]+)['"]?\s*(?:#.*)?$/)
        if (!item) break
        list.push(item[1]!)
      }
      return list
    }
  }
  const data = JSON.parse(read(join(dir, 'package.json')) ?? '{}')?.workspaces
  const list = data?.packages ?? data
  return Array.isArray(list) ? list.filter((item): item is string => typeof item === 'string') : []
}
type Entry = { name: string; path: string; directory: string }
function discover(root: string): Entry[] {
  for (let dir = dirname(root); dir !== dirname(dir); dir = dirname(dir)) {
    const globs = patterns(dir).map((p) => p.replace(/^(!?)\.\//, '$1').replace(/\/$/, ''))
    if (!globs.length) continue
    const include = globs.filter((p) => !p.startsWith('!'))
    const exclude = globs.filter((p) => p.startsWith('!')).map((p) => p.slice(1))
    const accepts = (path: string) =>
      include.some((p) => matchesGlob(path, p)) && !exclude.some((p) => matchesGlob(path, p))
    const app = relative(dir, root).split(sep).join('/')
    if (!accepts(app)) return []
    const entries: Entry[] = []
    let budget = 5000
    function walk(folder: string, possible: string[], depth: number) {
      for (const item of readdirSync(join(dir, folder), { withFileTypes: true })) {
        if (
          !item.isDirectory() ||
          item.name.startsWith('.') ||
          ['node_modules', 'dist', 'build', 'coverage', 'vendor'].includes(item.name) ||
          /[\\:]/.test(item.name)
        )
          continue
        const path = folder ? folder + '/' + item.name : item.name
        if (path === app) continue
        const next = possible.filter(
          (p) => p.includes('**') || matchesGlob(item.name, p.split('/')[depth] ?? ''),
        )
        if (!next.length) continue
        if (--budget < 0) throw invalid()
        const directory = join(dir, path)
        if (accepts(path) && !app.startsWith(path + '/')) {
          const file = join(directory, 'package.json')
          if (lstatSync(file, { throwIfNoEntry: false })?.isFile()) {
            const name = JSON.parse(read(file) ?? '{}')?.name
            if (typeof name === 'string' && name) entries.push({ name, path, directory })
            continue
          }
        }
        if (depth < 12 && next.some((p) => p.includes('**') || p.split('/').length > depth + 1))
          walk(path, next, depth + 1)
      }
    }
    walk('', include, 0)
    return entries
  }
  return []
}
function snapshot(root: string) {
  const raw = read(join(root, settings))
  let selected: unknown
  try {
    const parsed = JSON.parse(raw ?? '{"packages":[]}')
    if (Object.keys(parsed).length !== 1) throw invalid()
    selected = parsed.packages
  } catch {
    throw invalid()
  }
  if (!Array.isArray(selected) || !selected.every((x) => typeof x === 'string')) throw invalid()
  return {
    selected: selected as string[],
    revision: createHash('sha256')
      .update(raw ?? '')
      .digest('hex'),
  }
}

export function workspaceSettings(root: string, input: unknown) {
  const entries = discover(root).map(({ name, path }) => ({ name, path }))
  const current = snapshot(root)
  if (!input || typeof input !== 'object') throw invalid()
  if (!Object.keys(input).length) return { ...current, entries }
  if (
    !('revision' in input) ||
    input.revision !== current.revision ||
    !('selected' in input) ||
    !Array.isArray(input.selected)
  )
    throw invalid()
  const selected = [...new Set(input.selected)]
  if (!selected.every((path) => entries.some((entry) => entry.path === path))) throw invalid()
  const file = join(root, settings)
  const tmp = file + '.' + randomUUID()
  writeFileSync(tmp, JSON.stringify({ packages: selected }, null, 2) + '\n', { flag: 'wx' })
  try {
    if (snapshot(root).revision !== current.revision) throw invalid()
    renameSync(tmp, file)
  } catch (error) {
    unlinkSync(tmp)
    throw error
  }
  return { ...snapshot(root), entries }
}

export function enabledWorkspaces(root: string) {
  const { selected } = snapshot(root)
  if (!selected.length) return []
  return discover(root).filter((entry) => selected.includes(entry.path))
}

export const workspacePrefix = '@workspace/'
export function sourceTarget(root: string, path: string) {
  if (!path.startsWith(workspacePrefix)) return { root, path }
  const entry = enabledWorkspaces(root).find((item) =>
    path.startsWith(workspacePrefix + item.path + '/'),
  )
  if (!entry) throw invalid()
  const local = path.slice(workspacePrefix.length + entry.path.length + 1)
  if (
    !/\.[jt]sx?$/.test(local) ||
    /[\\:]/.test(local) ||
    local.split('/').some((part) => !part || part.startsWith('.') || part === 'node_modules')
  )
    throw invalid()
  return { root: entry.directory, path: local }
}
