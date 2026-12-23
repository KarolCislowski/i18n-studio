import { randomUUID, createHash } from 'node:crypto'
import { relative, sep } from 'node:path'
import {
  CatalogError,
  RevisionConflict,
  jsonCatalogs,
  catalogImport,
  type CatalogRow,
} from '@i18n-studio/adapter-json'
import { diagnose, richTextIssue } from '@i18n-studio/core'
import { record } from '../src/shared/metadata'
import type { Reviews } from './refactoring/reviews'
import { commit } from './setup/fileChanges'

type Edit = { key: string; before: string | null; after: string }
function validate(
  input: unknown,
  rows: CatalogRow[],
  locales: string[],
  tags: Record<string, string[]>,
) {
  if (
    !record(input) ||
    typeof input.locale !== 'string' ||
    !locales.includes(input.locale) ||
    typeof input.namespace !== 'string' ||
    typeof input.missingOnly !== 'boolean' ||
    !Array.isArray(input.entries)
  )
    throw new CatalogError('Choose a configured language and a translation file.')
  const { locale, namespace, missingOnly } = input
  const existing = new Map(rows.map((row) => [row.key, row.values]))
  const groups = new Set<string>()
  for (const { key } of rows)
    for (let i = key.indexOf('.'); i !== -1; i = key.indexOf('.', i + 1))
      groups.add(key.slice(0, i))
  const seen = new Set<string>()
  const changes: Edit[] = []
  for (const pair of input.entries) {
    if (
      !Array.isArray(pair) ||
      pair.length !== 2 ||
      typeof pair[0] !== 'string' ||
      typeof pair[1] !== 'string'
    )
      throw new CatalogError('Expected key and translation pairs.')
    const [key, after] = pair
    if (key.length > 512 || key.split('.').length > 32)
      throw new CatalogError('A translation key exceeds 512 characters or 32 levels.')
    if (seen.has(key)) throw new CatalogError('Duplicate key: ' + key)
    seen.add(key)
    if (!after.trim() || (namespace && !key.startsWith(namespace + '.'))) continue
    const values = existing.get(key) ?? {}
    const before = values[locale] ?? null
    if (before === after || (missingOnly && before?.trim())) continue
    if (
      groups.has(key) ||
      key.split('.').some((_, i, parts) => i > 0 && existing.has(parts.slice(0, i).join('.')))
    )
      throw new CatalogError('Namespace conflict: ' + key)
    const next = { ...values, [locale]: after }
    const problems = diagnose(
      next,
      locales.filter((code) => next[code]?.trim()),
    ).flatMap((issue) => issue.problems)
    if (problems.length) throw new CatalogError(key + ' · ' + problems.join(', '))
    const allowed = tags[key]
    if (Array.isArray(allowed)) {
      const issue = richTextIssue(after, before?.trim() ? before : after, allowed)
      if (issue) throw new CatalogError(key + ' · ' + issue)
    }
    changes.push({ key, before, after })
  }
  return { changes, locale, skipped: input.entries.length - changes.length }
}
export function importSession(
  root: string,
  directory: string,
  locales: string[],
  features: Record<string, string>,
  tags: Record<string, string[]>,
  reviews: Reviews,
) {
  const storage = jsonCatalogs(directory, locales, features)
  function files(locale: string, items: Edit[]) {
    return catalogImport(
      directory,
      locale,
      features,
      items.map(({ key, after }) => [key, after]),
    ).map(({ file, from, to }) => ({ path: relative(root, file).split(sep).join('/'), from, to }))
  }
  const fingerprint = (rows: CatalogRow[]) =>
    createHash('sha256').update(JSON.stringify(rows)).digest('hex')
  let pending:
    | {
        label: string
        token: string
        changes: Edit[]
        locale: string
        revision: string
        originals: Map<string, string>
      }
    | undefined
  function review(input: unknown, context?: { rows: CatalogRow[]; label: string }) {
    const rows = context?.rows ?? storage.list()
    const result = validate(input, rows, locales, tags)
    const all = files(result.locale, result.changes)
    const token = randomUUID()
    pending = {
      ...result,
      label: context?.label ?? 'Import translations',
      token,
      revision: fingerprint(rows),
      originals: new Map(all.map((f) => [f.path, f.from])),
    }
    return { ...result, token, paths: all.map((f) => f.path) }
  }
  function apply(input: unknown) {
    if (
      !pending ||
      !record(input) ||
      input.token !== pending.token ||
      !Array.isArray(input.keys) ||
      !input.keys.length
    )
      throw new CatalogError('Review the import before applying it.')
    const { changes, locale, revision, originals, token } = pending
    const keys = new Set(input.keys)
    const chosen = changes.filter((item) => keys.has(item.key))
    if (chosen.length !== input.keys.length)
      throw new CatalogError('Select only reviewed translations.')
    if (fingerprint(storage.list()) !== revision) throw new RevisionConflict()
    const selected = files(locale, chosen)
    if (selected.some((f) => f.from !== originals.get(f.path))) throw new RevisionConflict()
    reviews
      .stage(token, pending.label + ' · ' + locale, selected)
      .apply(() => commit(root, selected))
    pending = undefined
    return { count: chosen.length }
  }
  return { review, apply }
}
export type ImportPreview = ReturnType<ReturnType<typeof importSession>['review']>
