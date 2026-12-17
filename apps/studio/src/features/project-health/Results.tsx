import type { Diagnostic } from '@i18n-studio/core'
import type { CatalogRow } from '../../shared/catalog'
import { languageName } from '../../shared/languages'
import { ResultPages } from '../../shared/ResultPages'
import type { Snapshot } from './useHealth'

export type Item = NonNullable<Snapshot['copy']>['items'][number]
type Props = {
  locale: string
  search: string
  keys: CatalogRow[]
  candidates: Item[]
  phrases: [string, Item[]][]
  details: ReadonlyMap<string, Diagnostic>
  busy: boolean
  edit: (row: CatalogRow, locale: string) => void
  repeat: (text: string) => void
  update: (item: Item, create?: boolean) => void
}
export function Results({
  keys,
  candidates,
  phrases,
  search,
  locale,
  details,
  busy,
  edit,
  repeat,
  update,
}: Props) {
  return (
    <div className="health-list">
      {!keys.length && !candidates.length && !phrases.length && (
        <p>{search ? 'No matching results.' : 'No results in this category.'}</p>
      )}
      <ResultPages rows={keys} label="keys">
        {(row) => {
          const issue = details.get(row.key)
          const exists = Object.hasOwn(row.values, locale)
          return (
            <article key={row.key}>
              <div>
                <strong>{row.key}</strong>
                {issue?.reference && <small>Compared with {languageName(issue.reference)}</small>}
                {issue?.problems.map((problem) => (
                  <small className="health-problem" key={problem}>
                    {problem}
                  </small>
                ))}
                <small>
                  {exists
                    ? row.values[locale]?.trim() || 'Empty translation'
                    : 'Missing translation'}
                </small>
              </div>
              <button
                type="button"
                aria-label={(exists ? 'Edit ' : 'Add ') + row.key}
                onClick={() => edit(row, locale)}
              >
                {exists ? 'Edit' : 'Add'}
              </button>
            </article>
          )
        }}
      </ResultPages>
      <ResultPages rows={candidates} label="occurrences">
        {(item) => (
          <article key={item.id}>
            <div>
              <strong>{item.text}</strong>
              <small>
                {[
                  item.role ?? item.kind,
                  item.component,
                  item.path + ':' + item.line + ':' + item.column,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </small>
            </div>
            {!item.excluded && (item.canIntroduce || item.namespaces.length > 0) && (
              <button type="button" disabled={busy} onClick={() => update(item, true)}>
                Translate
              </button>
            )}
            <button type="button" disabled={busy} onClick={() => update(item)}>
              {item.excluded ? 'Restore' : 'Exclude'}
            </button>
          </article>
        )}
      </ResultPages>
      <ResultPages rows={phrases} label="phrases">
        {([text, group]) => (
          <article key={text}>
            <div>
              <strong>{text}</strong>
              <small>{group.length} occurrences</small>
            </div>
            <button type="button" onClick={() => repeat(text)}>
              Review occurrences
            </button>
          </article>
        )}
      </ResultPages>
    </div>
  )
}
