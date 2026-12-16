import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { projectFile } from './fileChanges'
import { candidates } from './candidates'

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
export function scanProject(root: string) {
  const items: Array<
    Omit<ReturnType<typeof candidates>[number], 'offset'> & { id: string; path: string }
  > = []
  const locations = new Map<
    string,
    { path: string; revision: string; line: number; offset: number }
  >()
  let scanned = 0,
    skipped = 0,
    bytes = 0,
    limited = false,
    remaining = 30000
  function walk(folder: string, depth: number) {
    const entries = readdirSync(folder ? projectFile(root, folder) : root, { withFileTypes: true })
    for (const entry of entries) {
      if (limited || --remaining < 0 || items.length >= 1000 || scanned + skipped >= 2000) {
        limited = true
        return
      }
      const name = entry.name
      if (name.startsWith('.') || excluded.has(name) || /[\\:]/.test(name)) continue
      const path = folder ? folder + '/' + name : name
      try {
        if (entry.isDirectory()) {
          if (depth < 15) walk(path, depth + 1)
          else skipped++
          continue
        }
        if (
          !entry.isFile() ||
          !/[.][jt]sx?$/.test(name) ||
          /\.(d|spec|test|stories|generated|min)\.[jt]sx?$/.test(name)
        )
          continue
        const file = projectFile(root, path)
        const stat = lstatSync(file)
        if (stat.size > 256 * 1024 || stat.nlink !== 1 || !stat.isFile()) {
          skipped++
          continue
        }
        bytes += stat.size
        if (bytes > 16 * 1024 * 1024) {
          limited = true
          return
        }
        const source = readFileSync(file, 'utf8')
        const revision = createHash('sha256').update(source).digest('hex')
        const found = candidates(path, source)
        scanned++
        for (const { offset, ...candidate } of found) {
          if (items.length >= 1000) {
            limited = true
            return
          }
          if (candidate.text.length > 500) {
            skipped++
            continue
          }
          const id = randomUUID()
          if (candidate.namespaces.length || candidate.canIntroduce)
            locations.set(id, { path, offset, revision, line: candidate.line })
          items.push({ ...candidate, id, path })
        }
      } catch {
        skipped++
      }
    }
  }
  walk('', 0)
  return { report: { items, scanned, skipped, limited }, locations }
}
