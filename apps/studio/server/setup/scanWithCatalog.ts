import { nativeCreator } from '../nativeCreator'
import type { Reviews } from '../refactoring/reviews'
import type { ScanProgress } from './scanSession'
import { setImmediate as yieldTurn } from 'node:timers/promises'
import { metadataStore } from '../metadata'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parse } from '@formatjs/icu-messageformat-parser'
import { CatalogError, jsonCatalogs } from '@i18n-studio/adapter-json'
import { prepareBatch } from './copyBatch'
import { scanProject, type SourceIndex } from './scan'

type Values = Record<string, string>
function plain(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false
  try {
    const parts = parse(value)
    return parts.length === 1 && parts[0]?.type === 0 && parts[0].value === value
  } catch {
    return false
  }
}

export async function scanWithCatalog(
  root: string,
  locales: string[],
  storage: ReturnType<typeof jsonCatalogs> | null,
  index: SourceIndex,
  signal: AbortSignal,
  progress?: (value: ScanProgress) => void,
  reviews?: Reviews,
  features: Record<string, string> = {},
) {
  const {
    report,
    locations,
    checkExclusions: checkDirectories,
  } = await scanProject(root, index, signal, progress, Object.keys(features).length > 0)
  const memory = new Map<string, string[]>()
  let processed = 0
  for (const { key, values } of storage?.list() ?? []) {
    if (++processed % 256 === 0) {
      await yieldTurn()
      signal.throwIfAborted()
    }
    if (!locales.every((locale) => plain(values[locale]))) continue
    for (const locale of locales) {
      const id = JSON.stringify([locale, values[locale]])
      const matches = memory.get(id) ?? []
      matches.push(key)
      memory.set(id, matches)
    }
  }
  const metadata = metadataStore(root)
  const excluded = new Set(metadata.exclusions())
  function enrich(item: (typeof report.items)[number]) {
    return {
      ...item,
      excluded: excluded.has(item.occurrence),
      matches: Object.fromEntries(
        locales.map((locale) => [
          locale,
          (memory.get(JSON.stringify([locale, item.text])) ?? [])
            .filter(
              (key) =>
                item.canIntroduce ||
                item.namespaces.filter((prefix) => !prefix || key.startsWith(prefix + '.'))
                  .length === 1,
            )
            .slice(0, 5),
        ]),
      ),
    }
  }
  const items: ReturnType<typeof enrich>[] = []
  for (const item of report.items) {
    if (++processed % 256 === 0) {
      await yieldTurn()
      signal.throwIfAborted()
    }
    items.push(enrich(item))
  }
  checkDirectories()
  const byId = new Map(items.map((item) => [item.id, item]))
  let pending: { token: string; apply: () => void } | undefined
  function review(input: unknown) {
    pending = undefined
    if (!storage || !input || typeof input !== 'object') throw Error('Missing project')
    const { id, ids, key, locale, reuse, values } = input as Record<string, unknown>
    const selected = ids === undefined ? [id] : ids
    if (
      !Array.isArray(selected) ||
      !selected.length ||
      selected.length > items.length ||
      (ids !== undefined && id !== undefined) ||
      new Set(selected).size !== selected.length ||
      typeof key !== 'string' ||
      typeof locale !== 'string' ||
      !locales.includes(locale)
    )
      throw Error('Invalid review')
    const rows = selected.map((value) => {
      const row = byId.get(value)
      const location = locations.get(value)
      if (!row || !location || row.excluded || !row.plain) throw Error('Unknown source')
      if (reuse === true && !row.matches[locale]?.includes(key)) throw Error('Unknown match')
      return { row, target: { ...location, id: row.id } }
    })
    const item = rows[0]!.row
    if (rows.some(({ row }) => row.text !== item.text)) throw Error('Select identical text only')
    function checkExclusions() {
      checkDirectories()
      const ignored = new Set(metadata.exclusions())
      if (rows.some(({ row }) => ignored.has(row.occurrence)))
        throw new CatalogError('An occurrence was excluded. Scan again.')
    }
    checkExclusions()
    const messages: Values = {}
    for (const code of locales) {
      const value =
        reuse === true
          ? storage.read(code, key).value
          : values && typeof values === 'object'
            ? (values as Record<string, unknown>)[code]
            : undefined
      if (!plain(value)) throw new CatalogError('Enter plain text for every language.')
      messages[code] = value
    }
    if (messages[locale] !== item.text)
      throw new CatalogError('The source text must match the scanned text.')
    const native = nativeCreator(root, key, locales, features)
    if (native && Object.values(messages).some((value) => value.includes('$t(')))
      throw new CatalogError('Enter plain text for every language.')
    const source = prepareBatch(
      root,
      rows.map((r) => r.target),
      key,
      native,
    )
    const catalog =
      reuse === true ? storage.prepareMany(key, {}, messages) : storage.prepareMany(key, messages)
    const token = randomUUID()
    const batch = reviews?.stage(
      token,
      (reuse ? 'Reuse ' : 'Extract ') + key,
      source.files,
      catalog.files,
    )
    pending = {
      token,
      apply: () => {
        checkExclusions()
        if (native && !isDeepStrictEqual(native, nativeCreator(root, key, locales, features)))
          throw new CatalogError('Translation runtime changed. Review the changes again.')
        const write = () => catalog.apply(source.apply)
        if (batch) batch.apply(write)
        else write()
      },
    }
    return {
      token,
      changes: source.previews,
      before: source.previews[0]!.before,
      after: source.previews[0]!.after,
      values: messages,
      key,
      reuse: reuse === true,
    }
  }
  function apply(input: unknown) {
    const plan = pending
    pending = undefined
    if (!plan || !isDeepStrictEqual(input, { token: plan.token }))
      throw Error('Review this change again')
    plan.apply()
  }
  function exclude(input: unknown) {
    if (!input || typeof input !== 'object' || !('id' in input) || !('excluded' in input))
      throw Error('Invalid exclusion')
    const item = typeof input.id === 'string' && byId.get(input.id)
    if (!item) throw Error('Unknown occurrence')
    pending = undefined
    checkDirectories()
    metadata.setExcluded(item.occurrence, input.excluded)
  }
  function candidate(id: unknown) {
    checkDirectories()
    const item = typeof id === 'string' ? byId.get(id) : undefined
    const location = item && locations.get(item.id)
    if (!item || !location || metadata.exclusions().includes(item.occurrence))
      throw new CatalogError('Occurrence unavailable. Scan again.')
    const namespaces = item.translatorScopes ?? item.namespaces
    return {
      text: item.text,
      location: {
        ...location,
        occurrence: item.occurrence,
        ...(namespaces.some(Boolean) ? { namespaces } : {}),
        ...(item.binding ? { binding: item.binding } : {}),
      },
    }
  }
  return {
    candidate,
    checkDirectories,
    exclude,
    report: { ...report, items, locales },
    review,
    apply,
  }
}
