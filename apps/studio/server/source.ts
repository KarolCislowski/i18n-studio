import { nativeExclusions } from './nativeExclusions'
import { commit as writeFiles, reverse } from './setup/fileChanges'
import { nativeCall, type NativeCreator } from './nativeCreator'
import { runtimeReview } from './integrations/editRuntime'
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
import { pathToFileURL } from 'node:url'
import { occurrenceIds } from '../../../packages/cli/src/occurrence'
import { replacement, visitLabels } from '../../../packages/cli/src/jsx.ts'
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

export function inspectSource(root: string, location: unknown) {
  if (!isLocation(location)) throw new CatalogError('Invalid source location.')
  const { path, line, offset, revision, occurrence } = location
  const file = sourceFile(root, path)
  if (lstatSync(file).size > 2 * 1024 * 1024)
    throw new CatalogError('Source file is too large to preview.')
  const source = readFileSync(file, 'utf8')
  if (createHash('sha256').update(source).digest('hex') !== revision)
    throw new CatalogError('Source changed. Close this preview and inspect the label again.')
  const identify = occurrenceIds(path)
  let component = ''
  let column = 0
  let definition: number | undefined
  visitLabels(
    source,
    (element, jsx, _checker, binding, _last, literal) => {
      const child = literal ?? jsx
      if (child.getStart() !== offset) return
      const position = child.getSourceFile().getLineAndCharacterOfPosition(offset)
      const id = identify(child)
      if (
        position.line + 1 !== line ||
        (occurrence && occurrence !== id) ||
        metadataStore(root).exclusions().includes(id)
      )
        return
      component = element.openingElement.tagName.getText()
      column = position.character + 1
      definition = binding?.origin?.line
    },
    undefined,
    'scan',
  )
  if (!component)
    throw new CatalogError('No verified label at this location. Inspect the text again.')
  const rows = source.split(/\r\n?|\n/)
  const numbers = new Set<number>()
  for (const center of [definition, line]) {
    if (!center) continue
    for (let n = Math.max(1, center - 2); n <= Math.min(rows.length, center + 2); n++)
      numbers.add(n)
  }
  const lines = [...numbers]
    .sort((a, b) => a - b)
    .map((n) => {
      const row = rows[n - 1]!
      const start = n === line ? Math.max(0, column - 160) : 0
      return {
        line: n,
        text:
          (start ? '…' : '') +
          row.slice(start, start + 360) +
          (row.length > start + 360 ? '…' : ''),
      }
    })
  return {
    component,
    lines,
    editor: 'vscode://file' + pathToFileURL(file).pathname + ':' + line + ':' + column,
  }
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
  native?: NativeCreator,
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
  const runtime = runtimeReview(root)
  const existing = replacement(
    original,
    offset,
    key,
    bindings,
    native ? nativeCall(native) : undefined,
  )
  let reason: string | undefined
  const change =
    existing ??
    (allowFirstTranslator
      ? firstTranslator(
          original,
          offset,
          key,
          bindings,
          (message) => {
            reason = message
          },
          native ?? runtime.select(),
        )
      : undefined)
  if (!change || change.line !== line)
    throw new CatalogError(
      native
        ? 'Check useTranslation. A single matching namespace and key prefix are required in a synchronous component.'
        : reason
          ? reason + ' Clear “Replace text in component” to create only the catalog entry.'
          : 'No matching translator. Check the source location and namespace.',
    )
  const { before, after, updated } = change
  const file = { path, from: original, to: updated }
  const metadata = native ? nativeExclusions(root, [file], [location]) : undefined
  const files = metadata ? [file, metadata] : [file]
  return {
    binding: change.binding,
    file,
    metadata,
    files,
    addsTranslator: !existing,
    before,
    after,
    apply<T>(commit?: () => T) {
      checkExclusion()
      runtime.verify()
      if (metadata) writeFiles(root, files)
      else writeChecked(root, path, original, updated)
      try {
        return commit?.()
      } catch (error) {
        try {
          if (metadata) writeFiles(root, reverse(files))
          else writeChecked(root, path, updated, original)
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
