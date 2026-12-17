import { createHash } from 'node:crypto'
import type { CatalogRow } from '@i18n-studio/adapter-json'
import { scanSources, type FileIndex } from '../setup/scanSources'
import { references, type Reference, type DirectUse } from './references'

export type ScannedUse = DirectUse & { fileRevision: string }
export function usageScanner(root: string, locales: string[], list: () => CatalogRow[]) {
  let index: FileIndex<Reference> = new Map()
  return async (signal: AbortSignal) => {
    const draft = new Map(index)
    signal.throwIfAborted()
    const catalog = new Map(list().map((row) => [row.key, row.values]))
    const groups = new Set<string>()
    for (const key of catalog.keys()) {
      for (let end = key.indexOf('.'); end !== -1; end = key.indexOf('.', end + 1))
        groups.add(key.slice(0, end))
    }
    const uses = new Map<string, ScannedUse[]>()
    const dynamic: Extract<Reference, { prefix: string }>[] = []
    const { checkExclusions, ...stats } = await scanSources(
      root,
      draft,
      signal,
      references,
      (ref, _path, fileRevision) => {
        if ('prefix' in ref) dynamic.push(ref)
        else if (ref.raw && groups.has(ref.key)) dynamic.push({ ...ref, prefix: ref.key + '.' })
        else {
          if (!uses.has(ref.key)) uses.set(ref.key, [])
          uses.get(ref.key)!.push({ ...ref, fileRevision })
        }
        return true
      },
    )
    const prefixes = [...new Set(dynamic.map((ref) => ref.prefix))]
    const keys = [...new Set([...catalog.keys(), ...uses.keys()])].sort().map((key) => {
      const locations = uses.get(key) ?? []
      const values = catalog.get(key) ?? {}
      const missing = locales.filter((locale) => !Object.hasOwn(values, locale))
      const uncertain = stats.skipped > 0 || prefixes.some((prefix) => key.startsWith(prefix))
      return {
        key,
        uses: locations,
        revision: createHash('sha256')
          .update(JSON.stringify([key, values, locations]))
          .digest('hex'),
        missing,
        status: locations.length ? 'used' : uncertain ? 'uncertain' : 'unused',
      } as const
    })
    checkExclusions()
    signal.throwIfAborted()
    index = draft
    return { ...stats, keys, dynamic }
  }
}
export type UsageReport = Awaited<ReturnType<ReturnType<typeof usageScanner>>>
