import { scanSources } from '../setup/scanSources'
import { scanExclusions } from '../setup/scanExclusions'
import {
  type MediaEntry,
  type MediaMarket,
  parseMediaManifest,
  plainMediaText,
  resolveMedia,
} from '../../src/features/media'
import { fallbackChain } from '../../src/shared/fallbacks'
import { mediaReferences } from './mediaReferences'
import { fileFacts } from './fileFacts'
import { publicFile } from './storage'

type Snapshot = {
  markets?: MediaMarket[]
  revision: string
  manifest: string
  fallbacks: Record<string, string>
}
type FileRow = {
  market?: string
  key: string
  source: string
  locale: string
  bytes?: number
  width?: number
  height?: number
}
type Issue = { key: string; code: string; detail: string }
function* filesFor(key: string, entry: MediaEntry): Generator<FileRow> {
  for (const [market, group] of [['', entry] as const, ...Object.entries(entry.markets ?? {})]) {
    const sources = group.shared !== undefined ? { shared: group.shared } : (group.variants ?? {})
    for (const [locale, source] of Object.entries(sources))
      yield { key, locale, source, ...(market && { market }) }
  }
}
function location(row: FileRow) {
  return row.market ? row.market + ' · ' + row.locale : row.locale
}
export async function inspectMedia(
  root: string,
  locales: string[],
  snapshot: Snapshot,
  baseline: Map<string, string>,
  catalog: Map<string, Record<string, string>>,
) {
  const manifest = parseMediaManifest(snapshot.manifest)
  const { fallbacks } = snapshot
  const registered = new Set(snapshot.markets?.map((item) => item.id))
  const issues: Issue[] = [],
    files: FileRow[] = []
  const used = new Set<string>()
  const seen = new Map<string, FileRow>()
  const hashes = new Map(baseline)
  const cache = new Map<string, Awaited<ReturnType<typeof fileFacts>>>()
  const exclusions = scanExclusions(root)
  let dynamic = 0
  function flag(key: string, code: string, detail: string) {
    issues.push({ key, code, detail })
  }
  const scan = await scanSources(
    root,
    new Map(),
    new AbortController().signal,
    mediaReferences,
    (ref, path) => {
      if (ref.key === undefined) dynamic++
      else if (!Object.hasOwn(manifest, ref.key))
        flag(ref.key, 'Unknown key', path + ':' + ref.line)
      else used.add(ref.key)
      return true
    },
  )
  for (const entry of Object.values(manifest)) {
    const links = entry.accessibility
    for (const target of [links?.poster, links?.captions, links?.transcript])
      if (target) used.add(target)
  }
  for (const [key, entry] of Object.entries(manifest)) {
    const links = entry.accessibility
    if (!used.has(key) && !dynamic && !scan.skipped && !scan.ignoredDirectories)
      flag(key, 'Possibly unused', 'No direct lookup or linked resource found.')
    if (entry.type === 'image' && !links?.decorative && !links?.altKey)
      flag(key, 'No alternative text', 'Check the component or mark the image as decorative.')
    if (entry.type === 'video' || entry.type === 'audio') {
      if (!links?.captions) flag(key, 'No captions', 'Check the player for captions.')
      if (!links?.transcript) flag(key, 'No transcript', 'Check for an accessible transcript.')
      if (!links?.labelKey)
        flag(key, 'No player label', 'Check the accessible name in the component.')
    }
    for (const locale of locales) {
      const result = resolveMedia(manifest, key, locale, fallbacks)
      if (!entry.marketRequired && result.status === 'missing') flag(key, 'Missing variant', locale)
      if (result.status === 'fallback') flag(key, 'Fallback', locale + ' → ' + result.locale)
      const text = links?.altKey ?? links?.labelKey
      if (text) {
        const values = catalog.get(text)
        const match = fallbackChain(locale, fallbacks).find((code) => values?.[code]?.trim())
        if (!match || !plainMediaText([values?.[match]]))
          flag(key, 'Missing text', locale + ' · ' + text)
        else if (match !== locale) flag(key, 'Text fallback', locale + ' → ' + match + ' · ' + text)
      }
    }
    for (const id of Object.keys(entry.markets ?? {})) {
      if (!registered.has(id))
        flag(key, 'Unregistered market', id + ' · Check Settings → Markets and the override ID.')
    }
    for (const row of filesFor(key, entry)) {
      const { source, locale, market } = row
      files.push(row)
      const identity = JSON.stringify([key, market, locale])
      const detail = market ? location(row) + ' · ' + source : source
      let digest = source
      if (source.startsWith('/')) {
        try {
          const path = 'public' + decodeURIComponent(source.split(/[?#]/, 1)[0]!)
          if ([...exclusions.ignored].some((dir) => path.startsWith(dir + '/'))) {
            flag(key, 'Excluded file', detail)
            continue
          }
          const file = publicFile(root, source)
          const facts = cache.get(file) ?? (await fileFacts(file))
          cache.set(file, facts)
          digest = facts.digest
          row.bytes = facts.bytes
          if (facts.width && facts.height) {
            row.width = facts.width
            row.height = facts.height
          }
          if (entry.type === 'subtitles' && !facts.vtt) flag(key, 'Invalid WebVTT', detail)
        } catch {
          flag(key, 'Unavailable file', detail)
          continue
        }
      }
      const first = seen.get(digest)
      if (first)
        flag(
          key,
          'Duplicate',
          location(row) + ' · same as ' + first.key + ' (' + location(first) + ')',
        )
      else seen.set(digest, row)
      const version = JSON.stringify([source, digest])
      if (!hashes.has(identity)) hashes.set(identity, version)
      else if (hashes.get(identity) !== version)
        flag(key, 'Changed source', location(row) + ' · ' + source)
    }
  }
  scan.checkExclusions()
  exclusions.check()
  return {
    hashes,
    report: {
      issues,
      files,
      dynamic,
      scanned: scan.scanned,
      skipped: scan.skipped,
      ignored: scan.ignoredDirectories,
    },
  }
}
export type HealthReport = Awaited<ReturnType<typeof inspectMedia>>['report']
