import { nativeCreator } from '../nativeCreator'
import type { Reviews } from '../refactoring/reviews'
import { randomUUID } from 'node:crypto'
import { relative, sep } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import { CatalogError, catalogKeyEdits, jsonCatalogs } from '@i18n-studio/adapter-json'
import { metadataKeyEdit } from '../metadata'
import { commit, verify } from '../setup/fileChanges'
import { resolveSplit } from './split'
import { usageScanner } from './report'
import { compareKeys, resolveMerge } from './merge'
import { sourceEdit } from './sourceEdits'

type Request = { key: string; target: string | null; merge?: unknown; split?: unknown }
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
  if ('split' in input) {
    if (!input.target || !input.split || 'merge' in input)
      throw new CatalogError('Choose a new key and a subset of its usages.')
    return { key: input.key, target: input.target, split: input.split }
  }
  if ('merge' in input) {
    if (!input.target || !input.merge)
      throw new CatalogError('Choose an existing destination before merging.')
    return { key: input.key, target: input.target, merge: input.merge }
  }
  return { key: input.key, target: input.target }
}
export function keyChanges(
  root: string,
  directory: string,
  locales: string[],
  features: Record<string, string>,
  tags: Record<string, string[]>,
  reviews?: Reviews,
) {
  const storage = jsonCatalogs(directory, locales, features)
  const scan = usageScanner(root, locales, () => storage.list(), directory)
  function compare(input: unknown) {
    const { key, target } = parse(input)
    if (!target) throw new CatalogError('Choose an existing destination.')
    const native = nativeCreator(root, key, locales, features)
    return compareKeys(root, storage.list(), key, target, !!native)
  }
  async function plan({ key, target, merge: decision, split }: Request) {
    if (Object.hasOwn(tags, key) || (target !== null && Object.hasOwn(tags, target)))
      throw new CatalogError('Update the configured rich text mapping manually.')
    const native = nativeCreator(root, key, locales, features)
    if (
      native &&
      target &&
      (!target.startsWith(native.namespace + '.') || !/^[-.\p{L}\p{N}_]+$/u.test(target))
    )
      throw new CatalogError('Keep the same i18next namespace and use a dotted key.')
    const report = await scan(new AbortController().signal, native?.settings)
    if (report.skipped || report.ignoredDirectories)
      throw new CatalogError(
        'Incomplete scan. Resolve skipped files or ignored directories before changing keys.',
      )
    const row = report.keys.find((row) => row.key === key)
    if (!row || row.missing.length === locales.length)
      throw new CatalogError('Source key not found.')
    if (report.dynamic.some((ref) => key.startsWith(ref.prefix) || target?.startsWith(ref.prefix)))
      throw new CatalogError('A dynamic reference may use this key. Resolve it before continuing.')
    if (native) {
      if (
        storage
          .list()
          .some((row) => Object.values(row.values).some((value) => value.includes('$t(')))
      )
        throw new CatalogError('Review nested i18next references before changing keys.')
      for (const name of [key, target]) {
        if (
          name &&
          (/_((ordinal_)?(zero|one|two|few|many|other))$/.test(name) ||
            report.keys.some(
              (item) => item.key.startsWith(name + '_') || name.startsWith(item.key + '_'),
            ))
        )
          throw new CatalogError('Review i18next plural and context families manually.')
      }
    }
    if (row.media && !split)
      throw new CatalogError(
        'This key is linked in Media Library. Update its accessibility settings first.',
      )
    if (target === null && row.uses.length) throw new CatalogError('This key is still in use.')
    const uses = split ? resolveSplit(row, split) : row.uses
    const destination = report.keys.find((item) => item.key === target)
    const merge = decision ? resolveMerge(compare({ key, target }), decision) : undefined
    if (!merge && destination)
      throw new CatalogError('Destination key already exists or is referenced.')
    const { edits, values } = catalogKeyEdits(
      directory,
      locales,
      features,
      key,
      target,
      split ? 'copy' : merge,
    )
    const changes = edits.map(({ file, from, to }) => ({
      path: relative(root, file).split(sep).join('/'),
      from,
      to,
    }))
    const metadata = metadataKeyEdit(root, key, target, split ? 'copy' : merge)
    if (metadata) changes.push(metadata)
    const byPath = new Map<string, typeof uses>()
    for (const use of uses) {
      if (!byPath.has(use.path)) byPath.set(use.path, [])
      byPath.get(use.path)!.push(use)
    }
    const replacements: ReturnType<typeof sourceEdit>['replacements'] = []
    if (target !== null)
      for (const [path, selected] of byPath) {
        const edit = sourceEdit(root, path, key, target, selected, native?.settings)
        changes.push(edit.change)
        replacements.push(...edit.replacements)
      }
    for (const change of changes) verify(root, change)
    return {
      changes,
      native,
      values,
      uses,
      remaining: row.uses.length - uses.length,
      replacements,
      destinationUses: destination?.uses ?? [],
      context: merge?.context,
    }
  }
  let pending:
    | {
        token: string
        batch: ReturnType<Reviews['stage']> | undefined
        request: Request
        reviewed: Awaited<ReturnType<typeof plan>>
      }
    | undefined
  async function review(input: unknown) {
    pending = undefined
    const request = parse(input)
    const reviewed = await plan(request)
    const token = randomUUID()
    const action = request.split
      ? 'Split'
      : request.merge
        ? 'Merge'
        : request.target
          ? 'Move'
          : 'Delete'
    const batch = reviews?.stage(token, action + ' ' + request.key, reviewed.changes)
    pending = { token, request, reviewed, batch }
    return {
      key: request.key,
      target: request.target,
      merging: !!request.merge,
      splitting: !!request.split,
      remaining: reviewed.remaining,
      context: reviewed.context,
      destinationUses: reviewed.destinationUses,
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
      const write = () => commit(root, current.changes)
      if (item.batch) item.batch.apply(write)
      else write()
    } catch (error) {
      if (error instanceof CatalogError) throw error
      throw new CatalogError(
        'Could not apply the key change. Check the reviewed files and scan again.',
      )
    }
  }
  return { review, apply, compare }
}
export type KeyPreview = Awaited<ReturnType<ReturnType<typeof keyChanges>['review']>>
