import { randomUUID } from 'node:crypto'
import { relative, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { CatalogError, catalogKeyEdits, jsonCatalogs } from '@i18n-studio/adapter-json'
import { metadataKeyEdit } from '../metadata'
import { commit, verify } from '../setup/fileChanges'
import { usageScanner } from './report'
import { sourceEdit } from './sourceEdits'

type Request = { key: string; target: string | null }
function parse(input: unknown): Request {
  if (
    !input ||
    typeof input !== 'object' ||
    !('key' in input) ||
    typeof input.key !== 'string' ||
    !input.key ||
    !('target' in input) ||
    (input.target !== null &&
      (typeof input.target !== 'string' ||
        !input.target ||
        input.target === input.key ||
        /\p{Cc}/u.test(input.target)))
  )
    throw new CatalogError(
      'Choose a different, valid destination key or explicitly request deletion.',
    )
  return { key: input.key, target: input.target }
}
export function keyChanges(
  root: string,
  directory: string,
  locales: string[],
  features: Record<string, string>,
  tags: Record<string, string[]>,
) {
  const storage = jsonCatalogs(directory, locales, features)
  const scan = usageScanner(root, locales, () => storage.list())
  async function plan({ key, target }: Request) {
    if (Object.hasOwn(tags, key) || (target !== null && Object.hasOwn(tags, target)))
      throw new CatalogError('Update the configured rich text mapping manually.')
    const report = await scan(new AbortController().signal)
    if (report.skipped || report.ignoredDirectories)
      throw new CatalogError(
        'Incomplete scan. Resolve skipped files or ignored directories before changing keys.',
      )
    const row = report.keys.find((row) => row.key === key)
    if (!row || row.missing.length === locales.length)
      throw new CatalogError('Source key not found.')
    if (report.dynamic.some((ref) => key.startsWith(ref.prefix) || target?.startsWith(ref.prefix)))
      throw new CatalogError('A dynamic reference may use this key. Resolve it before continuing.')
    if (target === null && row.uses.length) throw new CatalogError('This key is still in use.')
    if (target !== null && report.keys.some((item) => item.key === target))
      throw new CatalogError('Destination key already exists or is referenced.')
    const { edits, values } = catalogKeyEdits(directory, locales, features, key, target)
    const changes = edits.map(({ file, from, to }) => ({
      path: relative(root, file).split(sep).join('/'),
      from,
      to,
    }))
    const metadata = metadataKeyEdit(root, key, target)
    if (metadata) changes.push(metadata)
    const counts = new Map<string, number>()
    for (const use of row.uses) counts.set(use.path, (counts.get(use.path) ?? 0) + 1)
    const replacements: ReturnType<typeof sourceEdit>['replacements'] = []
    if (target !== null)
      for (const [path, count] of counts) {
        const edit = sourceEdit(root, path, key, target, count)
        changes.push(edit.change)
        replacements.push(...edit.replacements)
      }
    for (const change of changes) verify(root, change)
    return { changes, values, uses: row.uses, replacements }
  }
  let pending:
    { token: string; request: Request; reviewed: Awaited<ReturnType<typeof plan>> } | undefined
  async function review(input: unknown) {
    pending = undefined
    const request = parse(input)
    const reviewed = await plan(request)
    const token = randomUUID()
    pending = { token, request, reviewed }
    return {
      ...request,
      token,
      files: reviewed.changes.map((change) => change.path),
      values: reviewed.values,
      uses: reviewed.uses,
      replacements: reviewed.replacements,
    }
  }
  async function apply(token: unknown) {
    const item = pending
    pending = undefined
    if (!item || token !== item.token) throw new CatalogError('Review the key change again.')
    const current = await plan(item.request)
    if (!isDeepStrictEqual(current, item.reviewed))
      throw new CatalogError('Files changed. Review the key change again.')
    try {
      commit(root, current.changes)
    } catch {
      throw new CatalogError(
        'Could not apply the key change. Check the reviewed files and scan again.',
      )
    }
  }
  return { review, apply }
}
export type KeyPreview = Awaited<ReturnType<ReturnType<typeof keyChanges>['review']>>
