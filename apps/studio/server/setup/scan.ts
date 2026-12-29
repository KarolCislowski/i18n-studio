import { editRuntime } from '../integrations/editRuntime'
import { randomUUID } from 'node:crypto'
import { scanSources, type FileIndex } from './scanSources'
import type { ScanProgress } from './scanSession'
import { candidates } from './candidates'
export type SourceIndex = FileIndex<ReturnType<typeof candidates>[number]>
export async function scanProject(
  root: string,
  index: SourceIndex,
  signal: AbortSignal,
  progress?: (value: ScanProgress) => void,
) {
  const runtime = editRuntime(root) ?? null
  const items: Array<
    Omit<ReturnType<typeof candidates>[number], 'offset'> & { id: string; path: string }
  > = []
  const locations = new Map<
    string,
    { path: string; revision: string; line: number; offset: number }
  >()
  const { checkExclusions, ...stats } = await scanSources(
    root,
    index,
    signal,
    (path, source) => candidates(path, source, runtime),
    ({ offset, ...candidate }, path, revision) => {
      if (candidate.text.length > 500) return false
      const id = randomUUID()
      if (candidate.namespaces.length || candidate.canIntroduce)
        locations.set(id, { path, offset, revision, line: candidate.line })
      items.push({ ...candidate, id, path })
      return true
    },
    progress,
    false,
    runtime ?? 'unresolved',
  )
  return { report: { items, ...stats, limited: false }, locations, checkExclusions }
}
