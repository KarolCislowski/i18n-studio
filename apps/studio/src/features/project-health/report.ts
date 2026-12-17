import { diagnose, type Diagnostic } from '@i18n-studio/core'
import type { CatalogRow } from '../../shared/catalog'
import { repeatedPhrases } from '../../shared/phrases'
type Usage = { key: string; status: string }
export function coverage(rows: CatalogRow[], locales: string[], usage: Usage[] = []) {
  const entries = new Map(rows.map((row) => [row.key, row]))
  const unused: CatalogRow[] = []
  for (const { key, status } of usage) {
    const row = entries.get(key)
    if (!row) entries.set(key, { key, values: {} })
    else if (status === 'unused') unused.push(row)
  }
  const ordered = [...entries.values()].sort((a, b) => a.key.localeCompare(b.key))
  type Issue = Diagnostic & { row: CatalogRow }
  const languages = locales.map((locale) => ({
    locale,
    missing: [] as CatalogRow[],
    icu: [] as Issue[],
    mismatches: [] as Issue[],
    total: ordered.length,
    filled: ordered.length,
  }))
  const byLocale = new Map(languages.map((language) => [language.locale, language]))
  for (const row of ordered) {
    for (const issue of diagnose(row.values, locales)) {
      const language = byLocale.get(issue.locale)!
      if (!Object.hasOwn(row.values, issue.locale) || !row.values[issue.locale]?.trim()) {
        language.missing.push(row)
        language.filled--
      } else if (issue.reference) language.mismatches.push({ ...issue, row })
      else language.icu.push({ ...issue, row })
    }
  }
  return { languages, unused }
}

export function sourceGroups<
  T extends { text: string; excluded: boolean; role?: string | undefined },
>(items: T[]) {
  return {
    hardcoded: items.filter((i) => !i.excluded),
    excluded: items.filter((i) => i.excluded),
    repeated: repeatedPhrases(items),
  }
}
