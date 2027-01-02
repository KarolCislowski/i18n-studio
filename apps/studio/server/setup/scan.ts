import {
  nativeReferences,
  type NativeReference,
  type NativeSettings,
} from '../keyUsage/i18nextReferences'
import { analyzeStack } from './analyze'
import { discoverResources } from './i18nextResources'
import { editRuntime } from '../integrations/editRuntime'
import { randomUUID } from 'node:crypto'
import { scanSources, type FileIndex } from './scanSources'
import type { ScanProgress } from './scanSession'
import { candidates } from './candidates'
export type SourceIndex = FileIndex<ReturnType<typeof candidates>[number] | NativeReference>
export function nativeSettings(root: string): NativeSettings | undefined {
  try {
    const stack = analyzeStack(root)
    if (stack.framework !== 'react' || stack.i18next !== 'paired') return
  } catch {
    return
  }
  const { options, uncertain, initialized } = discoverResources(root)
  return { options, initialized, uncertain: !!uncertain }
}
export async function scanProject(
  root: string,
  index: SourceIndex,
  signal: AbortSignal,
  progress?: (value: ScanProgress) => void,
  nativeEdits = false,
) {
  const runtime = editRuntime(root) ?? null
  const settings = runtime ? undefined : nativeSettings(root)
  let limited = false
  const i18next: NativeReference[] = []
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
    (path, source) => {
      const text = candidates(path, source, runtime, nativeEdits ? settings : undefined)
      if (!settings) return text
      const { references, ranges } = nativeReferences(path, source, settings)
      return [
        ...references,
        ...text.filter(
          (item) => !ranges.some(({ start, end }) => item.offset >= start && item.offset < end),
        ),
      ]
    },
    (entry, path, revision) => {
      if (!('offset' in entry)) {
        if (
          i18next.length >= 10000 ||
          [entry.key, entry.namespace, entry.component].some((part) => part && part.length > 500)
        ) {
          limited = true
          return false
        }
        i18next.push(entry)
        return true
      }
      const { offset, ...candidate } = entry
      if (candidate.text.length > 500) return false
      const id = randomUUID()
      if (candidate.namespaces.length || candidate.canIntroduce)
        locations.set(id, { path, offset, revision, line: candidate.line })
      items.push({ ...candidate, id, path })
      return true
    },
    progress,
    false,
    settings ? JSON.stringify([settings, nativeEdits]) : (runtime ?? 'unresolved'),
  )
  return {
    report: { items, ...(settings ? { i18next } : {}), ...stats, limited },
    locations,
    checkExclusions,
  }
}
