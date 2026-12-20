import { SourceComparison } from '../../shared/SourceChange'
import type { KeyboardEvent } from 'react'
import type { CatalogRow, TableRow } from '../../shared/catalog'
import { locales } from '../../shared/languages'
import { statusOf } from './rows'

function navigate(event: KeyboardEvent<HTMLButtonElement>, i: number, j: number) {
  const arrows: Record<string, [number, number]> = {
    ArrowUp: [i - 1, j],
    ArrowDown: [i + 1, j],
    ArrowLeft: [i, j - 1],
    ArrowRight: [i, j + 1],
  }
  const next = arrows[event.key]
  if (!next || event.altKey || event.metaKey || event.ctrlKey) return
  event.preventDefault()
  event.currentTarget
    .closest('table')
    ?.querySelector<HTMLButtonElement>('[data-cell="' + next.join('-') + '"]')
    ?.focus()
}

type Props = {
  rows: TableRow[]
  locale: string
  selected: string[]
  select: (keys: string[]) => void
  edit: (row: CatalogRow, locale: string) => void
  sources: ((key: string) => void) | undefined
}
export function Grid({ rows, locale, selected, select, edit, sources }: Props) {
  const eligible = rows.filter((row) => statusOf(row, locale) !== 'Missing').map((row) => row.key)
  const all = eligible.length > 0 && eligible.every((key) => selected.includes(key))
  function toggle(keys: string[], add: boolean) {
    select(
      add ? [...new Set([...selected, ...keys])] : selected.filter((key) => !keys.includes(key)),
    )
  }
  return (
    <div className="translation-scroll">
      <table aria-label="Catalog translations">
        <thead>
          <tr>
            <th scope="col">
              <input
                type="checkbox"
                aria-label="Select page"
                disabled={!eligible.length}
                checked={all}
                onChange={(event) => toggle(eligible, event.target.checked)}
              />{' '}
              Key
            </th>
            {locales.map((code) => (
              <th scope="col" key={code}>
                {code}
                {code === locale && <small> · Review language</small>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={row.key}>
              <th scope="row">
                <label>
                  <input
                    type="checkbox"
                    checked={selected.includes(row.key)}
                    disabled={!eligible.includes(row.key)}
                    onChange={(event) => toggle([row.key], event.target.checked)}
                  />
                  <code>{row.key}</code>
                </label>
                {sources && (
                  <button aria-label={'Key usage for ' + row.key} onClick={() => sources(row.key)}>
                    Key usage
                  </button>
                )}
              </th>
              {locales.map((code, j) => {
                const status = statusOf(row, code)
                const change = row.changes?.[code]
                return (
                  <td key={code}>
                    <button
                      data-cell={i + '-' + j}
                      onKeyDown={(e) => navigate(e, i, j)}
                      onClick={() => edit(row, code)}
                    >
                      <span>
                        <span className="cell-action">
                          Edit {row.key} in {code}{' '}
                        </span>
                        <span lang={code} dir="auto">
                          {status === 'Missing' ? 'Add translation' : row.values[code]}
                        </span>
                        <small data-state={status}>{status}</small>
                      </span>
                    </button>
                    {status !== 'Missing' && change && (
                      <details>
                        <summary>Source changed · {change.locale}</summary>
                        <SourceComparison change={change} />
                      </details>
                    )}
                  </td>
                )
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {!rows.length && <p>No matching translations.</p>}
    </div>
  )
}
