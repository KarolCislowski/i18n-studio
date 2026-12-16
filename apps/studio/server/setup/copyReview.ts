import { metadataStore } from '../metadata'
import { randomUUID } from 'node:crypto'
import { isDeepStrictEqual } from 'node:util'
import { parse } from '@formatjs/icu-messageformat-parser'
import { CatalogError, jsonCatalogs } from '@i18n-studio/adapter-json'
import { prepareSource } from '../source'
import { catalogPaths, type configuredCatalogs } from './configuredCatalogs'
import { scanProject } from './scan'

type Project = ReturnType<typeof configuredCatalogs>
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

export function scanCopy(root: string, project: Project) {
  const { report, locations } = scanProject(root)
  const paths = project && catalogPaths(root, project)
  const locales = project?.locales ?? []
  const storage = paths && jsonCatalogs(paths.shared, locales, paths.features)
  const memory = new Map<string, string[]>()
  for (const { key, values } of storage?.list() ?? []) {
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
  const items = report.items.map((item) => ({
    ...item,
    excluded: excluded.has(item.occurrence),
    matches: Object.fromEntries(
      locales.map((locale) => [
        locale,
        (memory.get(JSON.stringify([locale, item.text])) ?? [])
          .filter(
            (key) =>
              item.namespaces.filter((prefix) => !prefix || key.startsWith(prefix + '.')).length ===
              1,
          )
          .slice(0, 5),
      ]),
    ),
  }))
  let pending: { token: string; apply: () => void } | undefined
  function review(input: unknown) {
    pending = undefined
    if (!storage || !input || typeof input !== 'object') throw Error('Missing project')
    const { id, key, locale, reuse, values } = input as Record<string, unknown>
    if (
      typeof id !== 'string' ||
      typeof key !== 'string' ||
      typeof locale !== 'string' ||
      !locales.includes(locale)
    )
      throw Error('Invalid review')
    const item = items.find((row) => row.id === id)
    const location = locations.get(id)
    if (!item || !location) throw Error('Unknown source')
    if (reuse === true && !item.matches[locale]?.includes(key)) throw Error('Unknown match')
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
    const source = prepareSource(root, { ...location, occurrence: item.occurrence }, key)
    const catalog =
      reuse === true ? storage.prepareMany(key, {}, messages) : storage.prepareMany(key, messages)
    const token = randomUUID()
    pending = { token, apply: () => source.apply(catalog.apply) }
    return {
      token,
      before: source.before,
      after: source.after,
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
    const item = items.find((row) => row.id === input.id)
    if (!item) throw Error('Unknown occurrence')
    pending = undefined
    metadata.setExcluded(item.occurrence, input.excluded)
  }
  return { project, exclude, report: { ...report, items, locales }, review, apply }
}
export type CopyReport = ReturnType<typeof scanCopy>['report']
export type CopyPreview = ReturnType<ReturnType<typeof scanCopy>['review']>
