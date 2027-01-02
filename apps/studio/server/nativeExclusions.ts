import { CatalogError } from '@i18n-studio/adapter-json'
import { visitLabels } from '../../../packages/cli/src/jsx'
import { occurrenceIds } from '../../../packages/cli/src/occurrence'
import { metadataStore } from './metadata'

function labels(path: string, source: string, removed?: Set<number>) {
  const identify = occurrenceIds(path)
  const result: { id: string; text: string }[] = []
  visitLabels(
    source,
    (_, jsx, _checker, _binding, _last, literal) => {
      const node = literal ?? jsx
      if (!removed?.has(node.getStart())) result.push({ id: identify(node), text: node.getText() })
    },
    undefined,
    'scan',
  )
  return result
}

// Adding an import or a hook changes syntax positions even for untouched labels.
export function nativeExclusions(
  root: string,
  files: { path: string; from: string; to: string }[],
  targets: { path: string; offset: number }[],
) {
  const store = metadataStore(root)
  const excluded = new Set(store.exclusions())
  if (!excluded.size) return
  const moves = new Map<string, string>()
  for (const { path, from, to } of files) {
    const removed = new Set(
      targets.filter((target) => target.path === path).map((target) => target.offset),
    )
    const before = labels(path, from, removed)
    if (!before.some((label) => excluded.has(label.id))) continue
    const after = labels(path, to)
    if (before.length !== after.length || before.some((label, i) => label.text !== after[i]?.text))
      throw new CatalogError('Cannot preserve text exclusions. Review the component manually.')
    before.forEach((label, i) => {
      if (excluded.has(label.id)) moves.set(label.id, after[i]!.id)
    })
  }
  if (moves.size) return store.moveExclusions(moves)
}
