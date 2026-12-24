import { useMemo, useState } from 'react'
import { MarketSelect } from '../media'
import { labels, marketCoverage } from './marketCoverage'
import type { Snapshot } from './coverage'

type Props = { snapshot: Snapshot; locales: string[] }
export function MarketBreakdown({ snapshot, locales }: Props) {
  const [market, select] = useState('')
  const [locale, choose] = useState(locales[0] ?? '')
  const [filter, show] = useState('')
  const [query, search] = useState('')
  const [limit, more] = useState(10)
  const { rows, counts, excluded } = useMemo(
    () => marketCoverage(snapshot, locale, market),
    [snapshot, locale, market],
  )
  const gaps = rows.filter((row) => row.missingLinks.length).length
  const matches = rows.filter((row) => {
    if (filter === 'links' ? !row.missingLinks.length : filter && row.status !== filter)
      return false
    return [row.key, row.source, ...row.missingLinks]
      .join(' ')
      .toLowerCase()
      .includes(query.trim().toLowerCase())
  })
  function reset() {
    show('')
    more(10)
  }
  return (
    <section className="market-breakdown" aria-label="Market coverage">
      <h3>Market coverage</h3>
      <div className="media-options">
        <label>
          Coverage market
          <MarketSelect
            label="Coverage market"
            markets={snapshot.markets ?? []}
            value={market}
            change={(id) => {
              select(id)
              reset()
            }}
          />
        </label>
        <label>
          Coverage language
          <select
            value={locale}
            onChange={(event) => {
              choose(event.target.value)
              reset()
            }}
          >
            {locales.map((code) => (
              <option key={code}>{code}</option>
            ))}
          </select>
        </label>
      </div>
      <p role="status">
        {rows.length - counts.missing} of {rows.length} keys resolve
        {excluded > 0 &&
          ' · ' + excluded + ' market-only ' + (excluded === 1 ? 'key' : 'keys') + ' excluded'}
      </p>
      <small>
        Counts reflect the manifest. Check file availability in the project findings below.
      </small>
      <div className="coverage-filters">
        {Object.entries({ ...labels, links: 'Missing links' }).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={filter === id}
            onClick={() => {
              show(filter === id ? '' : id)
              more(10)
            }}
          >
            {label} · {id === 'links' ? gaps : counts[id as keyof typeof counts]}
          </button>
        ))}
      </div>
      <input
        type="search"
        aria-label="Search coverage"
        placeholder="Search coverage by key or source"
        value={query}
        onChange={(event) => {
          search(event.target.value)
          more(10)
        }}
      />
      {matches.slice(0, limit).map((row) => (
        <div key={row.key} className="media-finding">
          <strong>{labels[row.status]}</strong>
          <code>{row.key}</code>
          <div>
            {row.required && <small>Market required · </small>}
            {row.detail}
            {row.source && <code>{row.source}</code>}
            {row.missingLinks.map((link) => (
              <small key={link}>Missing {link}</small>
            ))}
          </div>
        </div>
      ))}
      {!matches.length && <p>No keys match this selection.</p>}
      {matches.length > limit && (
        <button type="button" onClick={() => more(limit + 20)}>
          Show more keys
        </button>
      )}
    </section>
  )
}
