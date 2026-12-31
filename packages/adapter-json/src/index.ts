import { isDeepStrictEqual } from 'node:util'
import { createHash, randomUUID } from 'node:crypto'
import {
  realpathSync,
  openSync,
  closeSync,
  lstatSync,
  readFileSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, resolve } from 'node:path'
import { insertMessage, patchMessages } from './insert.ts'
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

function directoryCatalogs(
  directory: string,
  locales: readonly string[],
  reserved: readonly string[] = [],
  exclusive = false,
) {
  function load(locale: string) {
    if (!locales.includes(locale) || !/^[-A-Za-z0-9_]+$/.test(locale))
      throw new CatalogError('Unsupported locale.')
    const file = join(directory, locale + '.json')
    const stat = lstatSync(file)
    if (!stat.isFile() || (exclusive && stat.nlink !== 1))
      throw new CatalogError('Expected a regular catalog file.')
    const text = readFileSync(file, 'utf8')
    const parsed = parseCatalog(text)
    for (const name of reserved) {
      if (parsed.messages.has(name) || parsed.namespaces.has(name))
        throw new CatalogError(
          'Remove the reserved feature namespace ' +
            name +
            ' from the shared ' +
            locale +
            ' catalog.',
        )
    }
    return { file, text, mode: stat.mode, ...parsed }
  }

  function list(validateOnly = false): CatalogRow[] {
    const rows = new Map<string, Record<string, string>>()
    for (const locale of locales) {
      const { messages } = load(locale)
      if (validateOnly) continue
      for (const [key, node] of messages) {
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
  function prepareWrite(
    locale: string,
    key: string,
    value: string,
    expected: string,
    create: boolean,
  ) {
    const insert = create ? insertion(locale, key) : undefined
    const target = insert?.target ?? load(locale)
    const { text, file } = target
    if (revision(text) !== expected) throw new RevisionConflict()
    function replace() {
      const { offset, length } = entry(target, key)
      return text.slice(0, offset) + JSON.stringify(value) + text.slice(offset + length)
    }
    const to = insert ? insertMessage(text, target.namespaces, insert.path, value) : replace()
    return { files: [{ file, from: text, to }], apply: () => commit(target, to, value, expected) }
  }
  function create(locale: string, key: string, value: string, expected: string) {
    return prepareWrite(locale, key, value, expected, true).apply()
  }
  function save(locale: string, key: string, value: string, expected: string) {
    return prepareWrite(locale, key, value, expected, false).apply()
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
    function apply(updateSource?: () => void) {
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
        updateSource?.()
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
    return {
      revision: fingerprint,
      files: changes.map(({ target, updated }) => ({
        file: target.file,
        from: target.text,
        to: updated,
      })),
      apply,
    }
  }
  function lookup(locale: string, key: string): string | undefined {
    return load(locale).messages.get(key)?.value
  }
  return { lookup, read, save, list, prepareWrite, prepare, create, prepareMany }
}

export function validateFeatureCatalogs(
  directory: string,
  features: Readonly<Record<string, string>>,
) {
  const paths = new Set([resolve(directory)])
  for (const [name, path] of Object.entries(features)) {
    if (!/^[A-Za-z][A-Za-z0-9_-]*$/.test(name) || name === 'constructor' || name === 'prototype')
      throw new CatalogError('Invalid feature namespace: ' + name)
    if (paths.has(resolve(path)))
      throw new CatalogError('Each namespace needs its own catalog directory.')
    paths.add(resolve(path))
  }
}

export function jsonCatalogs(
  directory: string,
  locales: readonly string[],
  features: Readonly<Record<string, string>> = {},
): Omit<ReturnType<typeof directoryCatalogs>, 'list'> & { list: () => CatalogRow[] } {
  const names = Object.keys(features)
  if (!names.length) return directoryCatalogs(directory, locales)
  validateFeatureCatalogs(directory, features)
  const shared = directoryCatalogs(directory, locales, names, true)
  const owners = new Map(
    Object.entries(features).map(([name, path]) => [
      name,
      directoryCatalogs(path, locales, [], true),
    ]),
  )
  const paths = [directory, ...Object.values(features)].map((path) => resolve(path))
  function checkOwnership(includeRows = false) {
    for (const path of paths) {
      if (realpathSync(path) !== path)
        throw new CatalogError('Use regular catalog directories without symbolic links.')
    }
    return shared.list(!includeRows)
  }
  function owner(key: string) {
    checkOwnership()
    const dot = key.indexOf('.')
    const feature = owners.get(dot < 0 ? key : key.slice(0, dot))
    if (!feature) return { catalog: shared, local: key }
    if (dot < 0) throw new CatalogError('Expected a message inside the feature namespace.')
    if (key.length > 512 || key.split('.').length > 32)
      throw new CatalogError('Invalid translation key.')
    return { catalog: feature, local: key.slice(dot + 1) }
  }
  return {
    list() {
      const rows = checkOwnership(true)
      for (const [name, catalog] of owners) {
        for (const row of catalog.list()) rows.push({ ...row, key: name + '.' + row.key })
      }
      return rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0))
    },
    lookup(locale, key) {
      const { catalog, local } = owner(key)
      return catalog.lookup(locale, local)
    },
    read(locale, key) {
      const { catalog, local } = owner(key)
      return catalog.read(locale, local)
    },
    save(locale, key, value, expected) {
      const { catalog, local } = owner(key)
      return catalog.save(locale, local, value, expected)
    },
    prepare(locale, key) {
      const { catalog, local } = owner(key)
      return catalog.prepare(locale, local)
    },
    create(locale, key, value, expected) {
      const { catalog, local } = owner(key)
      return catalog.create(locale, local, value, expected)
    },
    prepareWrite(locale, key, value, expected, create) {
      const { catalog, local } = owner(key)
      const plan = catalog.prepareWrite(locale, local, value, expected, create)
      return {
        ...plan,
        apply() {
          checkOwnership()
          return plan.apply()
        },
      }
    },
    prepareMany(key, values, existing) {
      const { catalog, local } = owner(key)
      const plan = catalog.prepareMany(local, values, existing)
      return {
        revision: plan.revision,
        files: plan.files,
        apply(updateSource?: () => void) {
          checkOwnership()
          plan.apply(updateSource)
        },
      }
    },
  }
}

// Drop the property and any ancestors that would become empty. Keep sibling bytes intact.
function removeMessage(text: string, value: Node) {
  let property = value.parent!
  while (property.parent!.children!.length === 1 && property.parent!.parent) {
    property = property.parent!.parent!
  }
  const siblings = property.parent!.children!
  const index = siblings.indexOf(property)
  const previous = siblings[index - 1]
  const next = siblings[index + 1]
  const start = previous ? previous.offset + previous.length : property.offset
  const end = !previous && next ? next.offset : property.offset + property.length
  return text.slice(0, start) + text.slice(end)
}

export function catalogKeyEdits(
  directory: string,
  locales: string[],
  features: Record<string, string>,
  key: string,
  target: string | null,
  operation?:
    | 'copy'
    | {
        source: Record<string, string>
        destination: Record<string, string>
        values: Record<string, string>
      },
) {
  const storage = jsonCatalogs(directory, locales, features)
  const copy = operation === 'copy'
  const merge = operation === 'copy' ? undefined : operation
  if (copy && !target) throw new CatalogError('Choose a destination key.')
  const rows = storage.list()
  const row = rows.find((item) => item.key === key)
  if (!row) throw new CatalogError('The source key is missing. Scan again.')
  if (merge) {
    if (
      !target ||
      target === key ||
      !isDeepStrictEqual(row.values, merge.source) ||
      !isDeepStrictEqual(rows.find((item) => item.key === target)?.values, merge.destination)
    )
      throw new RevisionConflict()
    const additions = Object.fromEntries(
      Object.entries(row.values).filter(([code]) => !Object.hasOwn(merge.destination, code)),
    )
    storage.prepareMany(target, additions, merge.destination)
  } else if (target !== null) {
    if (rows.some((item) => item.key === target))
      throw new CatalogError('The destination already exists.')
    storage.prepareMany(target, row.values)
  }
  function owner(name: string) {
    const prefix = name.split('.')[0]!
    return Object.hasOwn(features, prefix)
      ? { directory: features[prefix]!, local: name.slice(prefix.length + 1) }
      : { directory, local: name }
  }
  const source = owner(key)
  const destination = target === null ? null : owner(target)
  const edits: { file: string; from: string; to: string }[] = []
  for (const [locale, value] of Object.entries(row.values)) {
    const file = join(source.directory, locale + '.json')
    const from = readFileSync(file, 'utf8')
    const node = parseCatalog(from).messages.get(source.local)
    if (!node || node.value !== value) throw new RevisionConflict()
    const edit = { file, from, to: copy ? from : removeMessage(from, node) }
    edits.push(edit)
    if (destination) {
      const path = join(destination.directory, locale + '.json')
      let output = edit
      if (path !== file) {
        const text = readFileSync(path, 'utf8')
        output = { file: path, from: text, to: text }
        edits.push(output)
      }
      const { namespaces, messages } = parseCatalog(output.to)
      const current = messages.get(destination.local)
      if (current?.value !== merge?.destination[locale]) throw new RevisionConflict()
      const chosen = merge?.values[locale] ?? value
      if (!current)
        output.to = insertMessage(output.to, namespaces, destination.local.split('.'), chosen)
      else if (current.value !== chosen)
        output.to =
          output.to.slice(0, current.offset) +
          JSON.stringify(chosen) +
          output.to.slice(current.offset + current.length)
    }
  }
  for (const edit of edits) parseCatalog(edit.to)
  return {
    edits: edits.filter((edit) => edit.from !== edit.to),
    values: merge?.values ?? row.values,
  }
}

// Import a single locale. Resolve every file from the configured catalog owners.
export function catalogImport(
  directory: string,
  locale: string,
  features: Record<string, string>,
  entries: readonly (readonly [string, string])[],
) {
  if (!/^[-A-Za-z0-9_]+$/.test(locale)) throw new CatalogError('Unsupported locale.')
  validateFeatureCatalogs(directory, features)
  const groups = new Map<string, [string[], string][]>()
  for (const [key, text] of entries) {
    const path = key.split('.')
    if (
      key.length > 512 ||
      path.length > 32 ||
      path.some(
        (part) =>
          !part ||
          part.trim() !== part ||
          /\p{Cc}/u.test(part) ||
          ['__proto__', 'constructor', 'prototype'].includes(part),
      )
    )
      throw new CatalogError('Invalid translation key: ' + key)
    let folder = directory
    if (Object.hasOwn(features, path[0]!)) {
      folder = features[path.shift()!]!
      if (!path.length) throw new CatalogError('Expected a key inside ' + key)
    }
    const file = join(folder, locale + '.json')
    if (!groups.has(file)) groups.set(file, [])
    groups.get(file)!.push([path, text])
  }
  return Array.from(groups, ([file, updates]) => {
    const stat = lstatSync(file)
    if (!stat.isFile() || stat.nlink !== 1 || realpathSync(file) !== resolve(file))
      throw new CatalogError('Expected a regular catalog file.')
    const from = readFileSync(file, 'utf8')
    let to: string
    try {
      to = patchMessages(from, parseCatalog(from), updates)
    } catch (error) {
      throw new CatalogError(error instanceof Error ? error.message : 'Invalid catalog import.')
    }
    parseCatalog(to)
    return { file, from, to }
  })
}

export function stringLeaves(text: string) {
  const errors: ParseError[] = []
  const root = parseTree(text, errors, { disallowComments: true })
  if (root?.type !== 'object' || errors.length) throw new CatalogError('Invalid JSON resource.')
  const entries: { segments: string[]; value: string; offset: number; length: number }[] = []
  let remainingPathBytes = 8 * 1024 * 1024
  function walk(node: Node, path: string[]) {
    if (node.type === 'string') remainingPathBytes -= Buffer.byteLength(JSON.stringify(path))
    if (
      path.length > 64 ||
      (node.type === 'string' && entries.length >= 20000) ||
      remainingPathBytes < 0
    )
      throw new CatalogError('Resource exceeds editor limits.')
    if (node.type === 'string') {
      entries.push({ segments: path, value: node.value, offset: node.offset, length: node.length })
      return
    }
    if (node.type !== 'object') return
    const seen = new Set<string>()
    for (const property of node.children ?? []) {
      const name = property.children?.[0]?.value
      const child = property.children?.[1]
      if (!child || typeof name !== 'string' || seen.has(name))
        throw new CatalogError('Invalid or duplicate resource key.')
      seen.add(name)
      walk(child, [...path, name])
    }
  }
  walk(root, [])
  return entries
}
