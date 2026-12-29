import { requireEditRuntime } from '../integrations/editRuntime'
import { CatalogError } from '@i18n-studio/adapter-json'
import type { Asset } from './inventory'
import { read } from './selection'
import { revision } from './storage'
import { rewrite } from './rewrite'
import type { Change } from '../setup/recovery'

export type Replacement = { use: Asset['uses'][number]; source: string; key: string }
export function batchChanges(
  root: string,
  folder: string,
  edits: Replacement[],
  selected: Record<string, Asset['uses']>,
) {
  const runtime = requireEditRuntime(root)
  const changes: Change[] = []
  if (edits.length > 100)
    throw new CatalogError('Select up to 100 component replacements per review.')
  const groups = new Map<string, Replacement[]>()
  for (const edit of edits) {
    const group = groups.get(edit.use.path) ?? []
    group.push({ ...edit, use: { ...edit.use } })
    groups.set(edit.use.path, group)
  }
  for (const [path, group] of groups) {
    const from = read(root, path)
    if (!from || revision(from) !== group[0]!.use.revision)
      throw new CatalogError('Component changed. Scan again.')
    const saved = Object.values(selected)
      .flat()
      .filter((use) => use.path === path && use.revision === group[0]!.use.revision)
    let to = from
    const bindings = new Map<string, string>()
    for (const [index, { use, source, key }] of group.entries()) {
      const change = rewrite(path, to, use.offset, source, folder, key, runtime, bindings)
      to = change.to
      for (const next of group.slice(index + 1))
        next.use.offset = change.move(next.use.offset).offset
      for (const item of saved) Object.assign(item, change.move(item.offset))
    }
    const digest = revision(to)
    for (const item of saved) item.revision = digest
    changes.push({ path, from, to })
  }
  return changes
}
