import type { CatalogRow } from '@i18n-studio/adapter-json'
import { coverage, sourceGroups } from '../../src/shared/health'
import { metadataStore } from '../metadata'
import { usageScanner } from '../keyUsage/report'
import { scanProject } from '../setup/scan'

export async function scanText(root: string) {
  const excluded = new Set(metadataStore(root).exclusions())
  const { report, checkExclusions } = await scanProject(
    root,
    new Map(),
    new AbortController().signal,
  )
  checkExclusions()
  const items = report.items
    .map(({ path, line, column, kind, role, component, text, occurrence }) => ({
      code: 'hardcoded' as const,
      path,
      line,
      column,
      kind,
      role,
      component,
      text,
      occurrence,
      excluded: excluded.has(occurrence),
    }))
    .sort((a, b) =>
      a.path < b.path ? -1 : a.path > b.path ? 1 : a.line - b.line || a.column - b.column,
    )
  const groups = sourceGroups(items)
  return {
    scanned: report.scanned,
    ignoredDirectories: report.ignoredDirectories,
    skippedText: report.skipped,
    hardcoded: groups.hardcoded,
    excluded: groups.excluded.length,
    repeated: groups.repeated.map(([text, rows]) => ({ text, count: rows.length })),
  }
}

export async function readReport(
  root: string,
  locales: string[],
  rows: CatalogRow[],
  directory?: string,
) {
  const { hardcoded, ...stats } = await scanText(root)
  const usage = await usageScanner(
    root,
    locales,
    () => rows,
    directory,
  )(new AbortController().signal)
  const { languages, unused } = coverage(rows, locales, usage.keys)
  const translations = languages.flatMap(({ locale, missing, icu, mismatches }) => [
    ...missing.map(({ key, values }) => ({
      code: Object.hasOwn(values, locale) ? ('empty' as const) : ('missing' as const),
      locale,
      key,
    })),
    ...icu.map(({ row }) => ({ code: 'icu' as const, locale, key: row.key })),
    ...mismatches.flatMap(({ row, reference, problems }) =>
      problems.map((problem) => ({
        code: 'mismatch' as const,
        locale,
        key: row.key,
        reference,
        problem,
      })),
    ),
  ])
  return {
    version: 1,
    complete: !stats.skippedText && !usage.skipped,
    ...stats,
    skippedUsage: usage.skipped,
    dynamicReferences: usage.dynamic.length,
    unused: unused.map((r) => r.key),
    languages: languages.map(({ locale, filled, total, icu, missing, mismatches }) => ({
      locale,
      filled,
      total,
      missing: missing.length,
      icu: icu.length,
      mismatches: mismatches.length,
    })),
    issues: [...translations, ...hardcoded],
  }
}
export type Report = Awaited<ReturnType<typeof readReport>>
export type Issue = Report['issues'][number]
