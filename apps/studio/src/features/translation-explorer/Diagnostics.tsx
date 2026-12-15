import type { Diagnostic } from '@i18n-studio/core'
import type { CatalogRow } from '../../shared/catalog'
import { languageName } from '../../shared/languages'

type Props = {
  issues: (Diagnostic & { row: CatalogRow })[]
  query: string
  selected: string | undefined
  onSelect: (row: CatalogRow, locale: string) => void
}

export function Diagnostics({ issues, query, selected, onSelect }: Props) {
  const matches = issues.filter(({ row }) =>
    row.key.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="diagnostics" role="region" aria-label="Translation diagnostics">
      {matches.map(({ row, locale, problems, reference }) => (
        <button
          key={JSON.stringify([row.key, locale])}
          onClick={() => onSelect(row, locale)}
          aria-pressed={selected === row.key}
        >
          <strong>{row.key}</strong>
          <span>
            {languageName(locale)}
            {reference && ' · Compared with ' + languageName(reference)}
          </span>
          {problems.map((problem) => (
            <small key={problem}>{problem}</small>
          ))}
        </button>
      ))}
      {!matches.length && <p>{issues.length ? 'No matching issues' : 'No issues found'}</p>}
    </div>
  )
}
