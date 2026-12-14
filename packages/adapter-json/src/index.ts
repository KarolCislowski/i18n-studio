import { createHash, randomUUID } from 'node:crypto'
import {
  openSync,
  closeSync,
  lstatSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join } from 'node:path'
import { parseTree, type ParseError, type Node } from 'jsonc-parser'

export class CatalogError extends Error {}
export class RevisionConflict extends CatalogError {
  constructor() {
    super('The catalog changed. Reload the latest version before saving.')
  }
}
export type Entry = { value: string; revision: string }

function revision(text: string) {
  return createHash('sha256').update(text).digest('hex')
}

function locate(text: string, key: string) {
  const errors: ParseError[] = []
  let node: Node | undefined = parseTree(text, errors, { disallowComments: true })
  if (!node || errors.length) throw new CatalogError('Invalid JSON catalog.')
  for (const segment of key.split('.')) {
    if (!segment || node?.type !== 'object') throw new CatalogError('Invalid translation key.')
    const matches: Node[] =
      node.children?.filter((property) => property.children?.[0]?.value === segment) ?? []
    if (matches.length > 1) throw new CatalogError('Ambiguous catalog entry.')
    node = matches[0]?.children?.[1]
  }
  if (node?.type !== 'string' || typeof node.value !== 'string')
    throw new CatalogError('Unknown translation key.')
  return { offset: node.offset, length: node.length, value: node.value }
}

export function jsonCatalogs(directory: string, locales: readonly string[]) {
  function load(locale: string, key: string) {
    if (!locales.includes(locale) || !/^[-A-Za-z0-9_]+$/.test(locale))
      throw new CatalogError('Unsupported locale.')
    const file = join(directory, locale + '.json')
    const stat = lstatSync(file)
    if (!stat.isFile()) throw new CatalogError('Expected a regular catalog file.')
    const text = readFileSync(file, 'utf8')
    return { file, text, mode: stat.mode, ...locate(text, key) }
  }

  function read(locale: string, key: string): Entry {
    const { text, value } = load(locale, key)
    return { value, revision: revision(text) }
  }

  function save(locale: string, key: string, value: string, expected: string): Entry {
    const { file, text, mode, offset, length } = load(locale, key)
    if (revision(text) !== expected) throw new RevisionConflict()
    const updated = text.slice(0, offset) + JSON.stringify(value) + text.slice(offset + length)
    if (updated === text) return { value, revision: expected }
    const temporary = file + '.' + randomUUID() + '.tmp'
    const descriptor = openSync(temporary, 'wx', mode)
    try {
      try {
        writeFileSync(descriptor, updated)
      } finally {
        closeSync(descriptor)
      }
      if (!lstatSync(file).isFile() || readFileSync(file, 'utf8') !== text)
        throw new RevisionConflict()
      renameSync(temporary, file)
    } catch (error) {
      unlinkSync(temporary)
      throw error
    }
    return { value, revision: revision(updated) }
  }
  return { read, save }
}
