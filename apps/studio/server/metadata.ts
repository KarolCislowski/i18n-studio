import { isOccurrence } from '../../../packages/cli/src/location.ts'
import { createHash, randomUUID } from 'node:crypto'
import { lstatSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import {
  isContext,
  isGlossary,
  isMetadata,
  isStatus,
  record,
  type Status,
  type MessageContext,
  type Metadata,
  type Term,
} from '../src/shared/metadata.ts'

type Review = { status: Status; hash: string }
type Data = {
  version: 1
  exclusions?: string[]
  messages: Record<string, MessageContext>
  reviews: Record<string, Record<string, Review>>
  glossary: Record<string, Term[]>
}
function valid(value: unknown): value is Data {
  return (
    record(value) &&
    value.version === 1 &&
    (value.exclusions === undefined ||
      (Array.isArray(value.exclusions) && value.exclusions.every(isOccurrence))) &&
    record(value.messages) &&
    Object.values(value.messages).every(isContext) &&
    record(value.glossary) &&
    Object.values(value.glossary).every(isGlossary) &&
    record(value.reviews) &&
    Object.values(value.reviews).every(
      (row) =>
        record(row) &&
        Object.values(row).every(
          (item) => record(item) && isStatus(item.status) && typeof item.hash === 'string',
        ),
    )
  )
}
function hash(text: string) {
  return createHash('sha256').update(text).digest('hex')
}
function get<T>(data: Record<string, T>, key: string) {
  return Object.hasOwn(data, key) ? data[key] : undefined
}
function contents(file: string) {
  const stat = lstatSync(file, { throwIfNoEntry: false })
  if (!stat) return undefined
  if (!stat.isFile()) throw new CatalogError('Expected a regular metadata file.')
  return readFileSync(file, 'utf8')
}
function serialize(data: Data, before: string | undefined) {
  if (before === undefined) return JSON.stringify(data, null, 2) + '\n'
  const newline = before.includes('\r\n') ? '\r\n' : '\n'
  const indent = before.match(/\n([ \t]+)"/)?.[1] ?? ''
  const trailing = before.slice(before.trimEnd().length)
  return JSON.stringify(data, null, indent).replaceAll('\n', newline) + trailing
}
function parse(text: string | undefined): Data {
  if (text === undefined) return { version: 1, messages: {}, reviews: {}, glossary: {} }
  try {
    const data: unknown = JSON.parse(text)
    if (valid(data)) return data
  } catch {
    // Reject unreadable metadata instead of replacing it with defaults.
  }
  throw new CatalogError('Invalid i18n-studio.metadata.json. Check the file before editing.')
}
export class MetadataConflict extends CatalogError {
  constructor() {
    super('Metadata or translation changed. Reload before saving.')
  }
}
export function metadataStore(root: string) {
  const file = join(root, 'i18n-studio.metadata.json')
  function read(key: string, locale: string, translation: string) {
    return session(parse(contents(file)), key, locale, translation)
  }
  function reviewStatus(data: Data, key: string, locale: string, translation: string): Status {
    const stored = get(get(data.reviews, key) ?? {}, locale)
    return stored?.status === 'Approved' && stored.hash !== hash(translation)
      ? 'Needs review'
      : (stored?.status ?? 'Unreviewed')
  }
  function session(data: Data, key: string, locale: string, translation: string) {
    const context = get(data.messages, key) ?? { description: '', usage: '', tone: '', limit: null }
    const review = reviewStatus(data, key, locale, translation)
    const value: Metadata = { ...context, review, terms: get(data.glossary, locale) ?? [] }
    return { value, revision: hash(JSON.stringify([key, locale, translation, value])) }
  }
  function save(
    key: string,
    locale: string,
    translation: string,
    input: unknown,
    revision: string,
  ) {
    if (!isMetadata(input))
      throw new CatalogError('Check the character limit, review status and glossary terms.')
    const before = contents(file)
    const data = parse(before)
    if (session(data, key, locale, translation).revision !== revision) throw new MetadataConflict()
    const { description, usage, tone, limit, review, terms } = input
    data.messages = { ...data.messages, [key]: { description, usage, tone, limit } }
    data.reviews = {
      ...data.reviews,
      [key]: { ...get(data.reviews, key), [locale]: { status: review, hash: hash(translation) } },
    }
    data.glossary = {
      ...data.glossary,
      [locale]: terms.map(({ avoid, preferred }) => ({ avoid, preferred })),
    }
    persist(before, data)
    return session(data, key, locale, translation)
  }
  function persist(before: string | undefined, data: Data) {
    const temp = file + '.' + randomUUID() + '.tmp'
    writeFileSync(temp, serialize(data, before), { flag: 'wx' })
    try {
      if (contents(file) !== before) throw new MetadataConflict()
      renameSync(temp, file)
    } catch (error) {
      unlinkSync(temp)
      throw error
    }
  }
  function exclusions() {
    return parse(contents(file)).exclusions ?? []
  }
  function setExcluded(occurrence: unknown, excluded: unknown) {
    if (!isOccurrence(occurrence) || typeof excluded !== 'boolean')
      throw new CatalogError('Invalid text exclusion.')
    const before = contents(file)
    const data = parse(before)
    const ids = new Set(data.exclusions)
    if (ids.has(occurrence) === excluded) return [...ids]
    if (excluded) ids.add(occurrence)
    else ids.delete(occurrence)
    data.exclusions = [...ids].sort()
    persist(before, data)
    return data.exclusions
  }
  function table(rows: import('@i18n-studio/adapter-json').CatalogRow[], input?: unknown) {
    const before = contents(file)
    const data = parse(before)
    const revision = () => hash(JSON.stringify([rows, data]))
    if (input !== undefined) {
      if (
        !record(input) ||
        !Array.isArray(input.keys) ||
        !input.keys.length ||
        typeof input.locale !== 'string' ||
        !isStatus(input.status)
      )
        throw new CatalogError('Select translations and a review status.')
      if (input.revision !== revision()) throw new MetadataConflict()
      const index = new Map(rows.map((row) => [row.key, row.values]))
      const { locale, status } = input
      for (const key of input.keys) {
        if (typeof key !== 'string') throw new CatalogError('Invalid review key.')
        const values = index.get(key)
        const text = values && get(values, locale)
        if (!text?.trim())
          throw new CatalogError('Only existing nonblank translations can be reviewed.')
        Object.defineProperty(data.reviews, key, {
          enumerable: true,
          configurable: true,
          writable: true,
          value: { ...get(data.reviews, key), [locale]: { status, hash: hash(text) } },
        })
      }
      persist(before, data)
    }
    return {
      revision: revision(),
      rows: rows.map((row) => ({
        ...row,
        reviews: Object.fromEntries(
          Object.entries(row.values).map(([locale, text]) => [
            locale,
            reviewStatus(data, row.key, locale, text),
          ]),
        ),
      })),
    }
  }
  return { read, save, exclusions, setExcluded, table }
}

export function keyContexts(root: string, key: string, target: string) {
  const { messages } = parse(contents(join(root, 'i18n-studio.metadata.json')))
  return { source: get(messages, key), target: get(messages, target) }
}

export function metadataKeyEdit(
  root: string,
  key: string,
  target: string | null,
  merge?:
    | 'copy'
    | {
        fromSource: Set<string>
        context: MessageContext | undefined
        values: Record<string, string>
        source: Record<string, string>
      },
) {
  const path = 'i18n-studio.metadata.json'
  const from = contents(join(root, path))
  if (from === undefined) return
  const data = parse(from)
  if (merge === 'copy') {
    if (target && (get(data.messages, target) || get(data.reviews, target)))
      throw new CatalogError('Destination metadata already exists.')
    return
  }
  if (merge && target !== null) {
    const source = get(data.messages, key)
    const old = get(data.reviews, key)
    const existing = get(data.reviews, target)
    if (!source && !old && !existing) return
    const original = JSON.stringify(data)
    if (merge.context) data.messages = { ...data.messages, [target]: merge.context }
    delete data.messages[key]
    const reviews: Record<string, Review> = {}
    for (const code of Object.keys(merge.values)) {
      const previous = get(old ?? {}, code)
      const entry = merge.fromSource.has(code)
        ? previous
        : (get(existing ?? {}, code) ??
          (merge.source[code] === merge.values[code] ? previous : undefined))
      if (entry) reviews[code] = entry
    }
    delete data.reviews[key]
    if (Object.keys(reviews).length) data.reviews = { ...data.reviews, [target]: reviews }
    else delete data.reviews[target]
    if (JSON.stringify(data) === original) return
    return { path, from, to: serialize(data, from) }
  }
  let changed = false
  for (const section of [data.messages, data.reviews]) {
    if (target !== null && Object.hasOwn(section, target))
      throw new CatalogError('Destination metadata already exists.')
    if (!Object.hasOwn(section, key)) continue
    if (target !== null)
      Object.defineProperty(section, target, { value: section[key], enumerable: true })
    delete section[key]
    changed = true
  }
  if (changed) return { path, from, to: serialize(data, from) }
}

export function copiedReviews(
  before: string | undefined,
  locale: string,
  entries: Map<string, string>,
) {
  const data = parse(before)
  for (const [key, text] of entries) {
    const row = get(data.reviews, key) ?? {}
    if (get(row, locale))
      throw new CatalogError('Review metadata already exists for ' + locale + '.')
    Object.defineProperty(data.reviews, key, {
      enumerable: true,
      configurable: true,
      value: { ...row, [locale]: { status: 'Needs review', hash: hash(text) } },
    })
  }
  return serialize(data, before)
}
