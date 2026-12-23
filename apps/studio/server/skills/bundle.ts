import { createHash } from 'node:crypto'
import { lstatSync, readFileSync } from 'node:fs'
import { projectFile } from '../setup/fileChanges'

export type Bundle = { version: string; files: Record<string, string> }
export const hash = (value: string) => createHash('sha256').update(value).digest('hex')
export const validVersion = (value: unknown): value is string =>
  typeof value === 'string' && /^\d+\.\d+\.\d+$/.test(value)
export const validName = (value: unknown): value is string =>
  typeof value === 'string' && /^i18n-studio-[a-z0-9-]+$/.test(value)
export const assets = ['SKILL.md', 'agents/openai.yaml']

export function readText(root: string, path: string) {
  const file = projectFile(root, path)
  const info = lstatSync(file, { throwIfNoEntry: false })
  if (!info) return undefined
  if (!info.isFile() || info.nlink !== 1 || info.size > 2_000_000)
    throw Error('Unsafe skill file: ' + path)
  const data = readFileSync(file)
  const text = data.toString('utf8')
  if (!data.equals(Buffer.from(text))) throw Error('Invalid UTF-8: ' + path)
  return text
}

export function loadBundle(root: string): Bundle {
  const invalid = 'Invalid Studio skill bundle.'
  const index = JSON.parse(readText(root, 'bundle.json') ?? 'null')
  if (
    index?.schemaVersion !== 1 ||
    !validVersion(index.version) ||
    !index.skills ||
    !Object.keys(index.skills).length
  )
    throw Error(invalid)
  const files: Record<string, string> = {}
  for (const [name, entries] of Object.entries(index.skills)) {
    if (!validName(name) || !Array.isArray(entries) || !entries.includes('SKILL.md'))
      throw Error(invalid)
    for (const entry of entries) {
      if (!assets.includes(entry)) throw Error(invalid)
      const path = name + '/' + entry
      const content = readText(root, path)
      if (!content || Object.hasOwn(files, path)) throw Error(invalid)
      files[path] = content
    }
  }
  return { version: index.version, files }
}
