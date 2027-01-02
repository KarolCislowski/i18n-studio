import { nativeExclusions } from '../nativeExclusions'
import { nativeCall, type NativeCreator } from '../nativeCreator'
import { runtimeReview } from '../integrations/editRuntime'
import { translatorDiagnostic } from '../translatorDiagnostic'
import { createHash } from 'node:crypto'
import { readFileSync, lstatSync } from 'node:fs'
import { CatalogError } from '@i18n-studio/adapter-json'
import {
  labelEnd,
  visitReviewLabels,
  translatorFor,
  translatorCall,
} from '../../../../packages/cli/src/jsx'
import { translatorInsertion } from '../firstTranslator'
import { commit, projectFile, reverse } from './fileChanges'
import type { SourceLocation } from '../../../../packages/cli/src/location'

type Target = SourceLocation & { id: string }
type Edit = { start: number; end: number; text: string }
export function prepareBatch(root: string, targets: Target[], key: string, native?: NativeCreator) {
  const previews: { id: string; before: string; after: string }[] = []
  const runtime = runtimeReview(root)
  const resolveCall = native ? nativeCall(native) : translatorFor
  const groups = new Map<string, Target[]>()
  for (const target of targets) {
    if (!groups.has(target.path)) groups.set(target.path, [])
    groups.get(target.path)!.push(target)
  }
  const files = Array.from(groups, ([path, group]) => {
    const file = projectFile(root, path)
    const stat = lstatSync(file, { throwIfNoEntry: false })
    if (!stat?.isFile() || stat.nlink !== 1 || stat.size > 256 * 1024)
      throw new CatalogError('Source changed. Scan again.')
    const from = readFileSync(file, 'utf8')
    const revision = createHash('sha256').update(from).digest('hex')
    if (group.some((t) => t.revision !== revision))
      throw new CatalogError('Source changed. Scan again.')
    const offsets = new Map(group.map((t) => [t.offset, t]))
    const edits: Edit[] = []
    const imports = new Set<string>()
    const bindings = new Set<number>()
    visitReviewLabels(from, (element, child, checker) => {
      const start = child.getStart()
      const target = offsets.get(start)
      if (!target) return
      offsets.delete(start)
      let call = resolveCall(child, checker(), key)
      const additions: string[] = []
      if (!call) {
        const insert = translatorInsertion(child, from, checker, native ?? runtime.select())
        if (!insert)
          throw new CatalogError(
            'No matching translator in ' +
              path +
              ' at line ' +
              target.line +
              '. ' +
              (native
                ? 'Check the useTranslation namespace and key prefix.'
                : translatorDiagnostic(child, checker(), key)) +
              ' Deselect this occurrence to continue.',
          )
        if (insert.importLine && !imports.has(insert.importLine)) {
          additions.push(insert.importLine)
          edits.push({ start: insert.importAt, end: insert.importAt, text: insert.imports })
          imports.add(insert.importLine)
        }
        if (!bindings.has(insert.start)) {
          additions.push(insert.translator)
          edits.push({ start: insert.start, end: insert.start, text: insert.binding })
          if (insert.closing) edits.push(insert.closing)
          bindings.add(insert.start)
        }
        call = translatorCall(
          insert.name,
          native ? key.slice(native.namespace.length + 1) : key,
          insert.quote,
        )
      }
      const end = labelEnd(child)
      edits.push({ start, end, text: call })
      additions.push(from.slice(element.getStart(), start) + call + from.slice(end, element.end))
      previews.push({ id: target.id, before: element.getText(), after: additions.join('\n') })
    })
    if (offsets.size) throw new CatalogError('Source changed. Scan again.')
    let to = from
    for (const edit of edits.sort((a, b) => b.start - a.start))
      to = to.slice(0, edit.start) + edit.text + to.slice(edit.end)
    return { path, from, to }
  })
  const metadata = native ? nativeExclusions(root, files, targets) : undefined
  if (metadata) files.push(metadata)
  return {
    files,
    previews,
    apply(save?: () => void) {
      runtime.verify()
      try {
        commit(root, files)
      } catch {
        throw new CatalogError(
          'Could not update the selected files. Check for edits and scan again.',
        )
      }
      try {
        save?.()
      } catch (error) {
        try {
          commit(root, reverse(files))
        } catch {
          throw new CatalogError('Catalog save failed. Check the selected files before retrying.')
        }
        throw error
      }
    },
  }
}
