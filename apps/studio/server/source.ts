import { sourceTarget } from './workspaces'
import { firstTranslator } from './firstTranslator'
import { metadataStore } from './metadata'
import { createHash, randomUUID } from 'node:crypto'
import {
  lstatSync,
  readFileSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs'
import { join, isAbsolute } from 'node:path'
import { CatalogError } from '@i18n-studio/adapter-json'
import { replacement } from '../../../packages/cli/src/jsx.ts'
import { isLocation } from '../../../packages/cli/src/location.ts'

function sourceFile(root: string, path: string) {
  if (
    isAbsolute(path) ||
    path.includes('\\') ||
    path.includes(':') ||
    !/[.](tsx|jsx)$/.test(path) ||
    path.split('/').some((part) => !part || part.startsWith('.') || part === 'node_modules')
  )
    throw new CatalogError('Invalid source path.')
  const target = sourceTarget(root, path)
  const file = join(realpathSync(target.root), target.path)
  try {
    if (realpathSync(file) === file && lstatSync(file).isFile()) return file
  } catch {
    /* Missing files are no longer valid targets. */
  }
  throw new CatalogError('Invalid source path.')
}

function writeChecked(root: string, path: string, expected: string, next: string) {
  const file = sourceFile(root, path)
  const temp = file + '.' + randomUUID() + '.tmp'
  writeFileSync(temp, next, { flag: 'wx', mode: lstatSync(file).mode })
  try {
    if (readFileSync(sourceFile(root, path), 'utf8') !== expected)
      throw new CatalogError('Source changed. Reload the preview.')
    renameSync(temp, file)
  } catch (error) {
    unlinkSync(temp)
    throw error
  }
}

export function prepareSource(
  root: string,
  location: unknown,
  key: string,
  allowFirstTranslator = false,
  bindings?: Record<string, string>,
) {
  if (!isLocation(location)) throw new CatalogError('Invalid source location.')
  const { path, offset, revision, line } = location
  const { occurrence } = location
  function checkExclusion() {
    if (occurrence && metadataStore(root).exclusions().includes(occurrence))
      throw new CatalogError('This text is excluded from translation. Restore it first.')
  }
  checkExclusion()
  const original = readFileSync(sourceFile(root, path), 'utf8')
  if (createHash('sha256').update(original).digest('hex') !== revision)
    throw new CatalogError('Source changed. Reload the preview.')
  const existing = replacement(original, offset, key, bindings)
  let reason: string | undefined
  const change =
    existing ??
    (allowFirstTranslator
      ? firstTranslator(original, offset, key, bindings, (message) => {
          reason = message
        })
      : undefined)
  if (!change || change.line !== line)
    throw new CatalogError(
      reason
        ? reason + ' Clear “Replace text in component” to create only the catalog entry.'
        : 'No matching translator. Check the source location and namespace.',
    )
  const { before, after, updated } = change
  return {
    binding: change.binding,
    file: { path, from: original, to: updated },
    addsTranslator: !existing,
    before,
    after,
    apply<T>(commit?: () => T) {
      checkExclusion()
      writeChecked(root, path, original, updated)
      try {
        return commit?.()
      } catch (error) {
        try {
          writeChecked(root, path, updated, original)
        } catch {
          throw new CatalogError(
            'Catalog save failed and the component could not be restored. Review the source file.',
          )
        }
        throw error
      }
    },
  }
}
