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
import { insertMessage } from './insert.ts'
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

function parseCatalog(text: string) {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { disallowComments: true })
  if (root?.type !== 'object' || errors.length) throw new CatalogError('Invalid JSON catalog.')
  const messages = new Map<string, Node>()
  const namespaces = new Map<string, Node>([['', root]])
  function walk(node: Node, prefix: string) {
    for (const property of node.children ?? []) {
      const name = property.children?.[0]?.value
      const child = property.children?.[1]
      if (!child || typeof name !== 'string' || !name || name.includes('.'))
        throw new CatalogError('Invalid catalog key.')
      const key = prefix + name
      if (messages.has(key) || namespaces.has(key))
        throw new CatalogError('Ambiguous catalog entry.')
      if (child.type === 'string') messages.set(key, child)
      else if (child.type === 'object') {
        namespaces.set(key, child)
        walk(child, key + '.')
      } else throw new CatalogError('Expected a string or namespace in the catalog.')
    }
  }
  walk(root, '')
  return { messages, namespaces }
}

export type CatalogRow = { key: string; values: Record<string, string> }

export function jsonCatalogs(directory: string, locales: readonly string[]) {
  function load(locale: string) {
    if (!locales.includes(locale) || !/^[-A-Za-z0-9_]+$/.test(locale))
      throw new CatalogError('Unsupported locale.')
    const file = join(directory, locale + '.json')
    const stat = lstatSync(file)
    if (!stat.isFile()) throw new CatalogError('Expected a regular catalog file.')
    const text = readFileSync(file, 'utf8')
    return { file, text, mode: stat.mode, ...parseCatalog(text) }
  }

  function list(): CatalogRow[] {
    const rows = new Map<string, Record<string, string>>()
    for (const locale of locales) {
      for (const [key, node] of load(locale).messages) {
        const values = rows.get(key) ?? {}
        values[locale] = node.value
        rows.set(key, values)
      }
    }
    return [...rows.keys()].sort().map((key) => ({ key, values: rows.get(key) ?? {} }))
  }

  function entry(catalog: ReturnType<typeof load>, key: string) {
    const node = catalog.messages.get(key)
    if (!node || typeof node.value !== 'string') throw new CatalogError('Unknown translation key.')
    return { offset: node.offset, length: node.length, value: node.value }
  }
  function read(locale: string, key: string): Entry {
    const catalog = load(locale)
    return { value: entry(catalog, key).value, revision: revision(catalog.text) }
  }

  function insertion(locale: string, key: string, getCatalog = load) {
    const path = key.split('.')
    if (
      key.length > 512 ||
      path.length > 32 ||
      path.some(
        (part) =>
          !part || part.trim() !== part || ['__proto__', 'constructor', 'prototype'].includes(part),
      )
    )
      throw new CatalogError('Invalid translation key.')
    const target = getCatalog(locale)
    if (target.messages.has(key))
      throw new CatalogError('This key already exists in ' + locale + '.')
    for (const language of locales) {
      const catalog = language === locale ? target : getCatalog(language)
      if (
        catalog.namespaces.has(key) ||
        path.some((_, i) => i > 0 && catalog.messages.has(path.slice(0, i).join('.')))
      )
        throw new CatalogError('The key conflicts with an existing namespace or message.')
    }
    return { target, path }
  }
  function prepare(locale: string, key: string) {
    return { revision: revision(insertion(locale, key).target.text) }
  }
  function create(locale: string, key: string, value: string, expected: string): Entry {
    const { target, path } = insertion(locale, key)
    const updated = insertMessage(target.text, target.namespaces, path, value)
    return commit(target, updated, value, expected)
  }
  function save(locale: string, key: string, value: string, expected: string): Entry {
    const catalog = load(locale)
    const { offset, length } = entry(catalog, key)
    const updated =
      catalog.text.slice(0, offset) + JSON.stringify(value) + catalog.text.slice(offset + length)
    return commit(catalog, updated, value, expected)
  }
  function commit(
    { text, file, mode }: ReturnType<typeof load>,
    updated: string,
    value: string,
    expected: string,
  ): Entry {
    if (revision(text) !== expected) throw new RevisionConflict()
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
  function prepareMany(
    key: string,
    values: Record<string, string>,
    existing: Record<string, string> = {},
  ) {
    const snapshots = new Map<string, ReturnType<typeof load>>()
    function snapshot(locale: string) {
      const cached = snapshots.get(locale)
      if (cached) return cached
      const catalog = load(locale)
      snapshots.set(locale, catalog)
      return catalog
    }
    const changes = Object.entries(values).map(([locale, value]) => {
      const { target, path } = insertion(locale, key, snapshot)
      const updated = insertMessage(target.text, target.namespaces, path, value)
      return { target, updated, value }
    })
    for (const [locale, value] of Object.entries(existing)) {
      if (entry(snapshot(locale), key).value !== value) throw new RevisionConflict()
    }
    const fingerprint = revision(
      JSON.stringify([...snapshots].map(([locale, catalog]) => [locale, revision(catalog.text)])),
    )
    function apply() {
      const undo: Array<() => void> = []
      try {
        for (const [locale] of Object.entries(existing)) {
          if (load(locale).text !== snapshot(locale).text) throw new RevisionConflict()
        }
        for (const { target, updated, value } of changes) {
          const saved = commit(target, updated, value, revision(target.text))
          undo.push(() => {
            commit({ ...target, text: updated }, target.text, value, saved.revision)
          })
        }
      } catch (error) {
        let failed = false
        for (const restore of undo.reverse()) {
          try {
            restore()
          } catch {
            failed = true
          }
        }
        if (failed)
          throw new CatalogError('Some catalogs could not be restored. Review the changed files.')
        throw error
      }
    }
    return { revision: fingerprint, apply }
  }
  return { read, save, list, prepare, create, prepareMany }
}
