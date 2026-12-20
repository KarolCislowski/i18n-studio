import { jsonCatalogs } from '@i18n-studio/adapter-json'
import { coverage } from '../../src/shared/health'
import { metadataStore } from '../metadata'
import type { catalogPaths } from './configuredCatalogs'

type Routes =
  | { strategy: 'browser' | 'profile' }
  | { strategy: 'url'; prefix: 'always' | 'as-needed'; pages: number }
type Issue = { key: string; detail?: string }
export function activationReadiness(
  root: string,
  paths: ReturnType<typeof catalogPaths>,
  active: string[],
  code: string,
  existing: boolean,
  routes: Routes,
) {
  const locales = [...active, code]
  const storage = jsonCatalogs(paths.shared, existing ? locales : active, paths.features)
  const source = active[0]!
  const snapshot = metadataStore(root, {
    locale: source,
    read: (key) => storage.lookup(source, key),
  }).table(storage.list())
  const { languages } = coverage(snapshot.rows, locales)
  const target = languages[active.length]!
  const issues: Record<
    'missing' | 'icu' | 'mismatches' | 'needsReview' | 'unreviewed' | 'reference',
    Issue[]
  > = {
    missing: target.missing.map(({ key }) => ({ key })),
    icu: target.icu.map(({ row, problems }) => ({ key: row.key, detail: problems.join(', ') })),
    mismatches: target.mismatches.map(({ row, reference, problems }) => ({
      key: row.key,
      detail: reference + ' · ' + problems.join(', '),
    })),
    needsReview: [],
    unreviewed: [],
    reference: [],
  }
  const invalid = new Set(languages[0]!.icu.map(({ row }) => row.key))
  let approved = 0
  for (const { key, values, reviews, changes } of snapshot.rows) {
    if (!values[code]?.trim()) continue
    if (!values[source]?.trim() || invalid.has(key))
      issues.reference.push({
        key,
        detail: source + (invalid.has(key) ? ' · Invalid ICU' : ' · Missing source'),
      })
    if (reviews[code] === 'Approved') approved++
    else if (reviews[code] === 'Needs review')
      issues.needsReview.push(changes[code] ? { key, detail: 'Source changed' } : { key })
    else issues.unreviewed.push({ key })
  }
  return {
    revision: snapshot.revision,
    report: { total: target.total, filled: target.filled, approved, issues, routes },
  }
}
export type ReadinessReport = ReturnType<typeof activationReadiness>['report']
