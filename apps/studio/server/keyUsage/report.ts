import { nativeSettings } from '../setup/scan'
import type { NativeSettings } from './i18nextReferences'
import { nativeUsage } from './nativeUsage'
import { mediaTextKeys } from '../media/textKeys'
import { createHash } from 'node:crypto'
import type { CatalogRow } from '@i18n-studio/adapter-json'
import { scanSources, type FileIndex } from '../setup/scanSources'
import type { Reference, DirectUse } from '../integrations/contracts'
import { loaders } from '../integrations/loaders'

export type ScannedUse = DirectUse & { fileRevision: string }
export function usageScanner(
  root: string,
  locales: string[],
  list: () => CatalogRow[],
  directory?: string,
) {
  let index: FileIndex<Reference> = new Map()
  return async (signal: AbortSignal, verified?: NativeSettings) => {
    const draft = new Map(index)
    signal.throwIfAborted()
    const settings = verified ?? nativeSettings(root)
    const references = settings ? nativeUsage(settings) : (await loaders.runtime()).references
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
      undefined,
      false,
      JSON.stringify(settings),
    )
    const media = directory ? mediaTextKeys(root, directory) : new Set<string>()
    const prefixes = [...new Set(dynamic.map((ref) => ref.prefix))]
    const keys = [...new Set([...catalog.keys(), ...uses.keys(), ...media])].sort().map((key) => {
      const locations = uses.get(key) ?? []
      const values = catalog.get(key) ?? {}
      const missing = locales.filter((locale) => !Object.hasOwn(values, locale))
      const uncertain = stats.skipped > 0 || prefixes.some((prefix) => key.startsWith(prefix))
      return {
        key,
        uses: locations,
        media: media.has(key),
        revision: createHash('sha256')
          .update(JSON.stringify([key, values, locations]))
          .digest('hex'),
        missing,
        status: locations.length || media.has(key) ? 'used' : uncertain ? 'uncertain' : 'unused',
      } as const
    })
    checkExclusions()
    signal.throwIfAborted()
    index = draft
    return { ...stats, keys, dynamic }
  }
}
export type UsageReport = Awaited<ReturnType<ReturnType<typeof usageScanner>>>
