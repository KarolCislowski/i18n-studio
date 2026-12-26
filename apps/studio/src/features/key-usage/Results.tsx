import type { UsageLocation } from '../../../server/integrations/contracts'
import { useState } from 'react'
import type { UsageReport } from '../../../server/keyUsage/report'
import { ResultPages } from '../../shared/ResultPages'

const labels = { used: 'Used', unused: 'Possibly unused', uncertain: 'Needs review' }
function location(use: UsageLocation) {
  return [use.component, [use.path, use.line, use.column].join(':')].filter(Boolean).join(' · ')
}

export function Results({
  report,
  manage,
  initialKey,
}: {
  initialKey: string
  report: UsageReport
  manage: (name: string) => void
}) {
  const [query, filter] = useState(initialKey)
  const [mode, show] = useState('all')
  const { keys, dynamic, scanned, skipped, ignoredDirectories } = report
  const search = query.trim().toLowerCase()
  const matches = (value: string) => value.toLowerCase().includes(search)
  const rows = keys.filter(
    (row) =>
      (mode === 'all' || mode === row.status || (mode === 'missing' && row.missing.length)) &&
      (matches(row.key) || row.uses.some((use) => matches(location(use)))),
  )
  const refs = dynamic.filter(
    (ref) =>
      matches(ref.prefix + '*') ||
      search.startsWith(ref.prefix.toLowerCase()) ||
      matches(location(ref)),
  )
  const total = mode === 'dynamic' ? refs.length : rows.length
  return (
    <>
      <p>
        {scanned} files scanned · {keys.length} keys · {dynamic.length} dynamic references
      </p>
      <p>Check custom wrappers and external consumers before changing a key.</p>
      {skipped > 0 && (
        <p role="alert">
          Incomplete scan. Skipped entries: {skipped}. Unreferenced keys need review.
        </p>
      )}
      {ignoredDirectories > 0 && <p>Ignored directories: {ignoredDirectories}.</p>}
      <div className="usage-filters">
        <label>
          Filter keys or files
          <input
            type="search"
            value={query}
            onChange={(e) => filter(e.target.value)}
            placeholder="Key, component or path"
          />
        </label>
        <label>
          Show results
          <select value={mode} onChange={(e) => show(e.target.value)}>
            <option value="all">All keys ({keys.length})</option>
            <option value="missing">
              Missing translations ({keys.filter((row) => row.missing.length).length})
            </option>
            {Object.entries(labels).map(([id, label]) => (
              <option key={id} value={id}>
                {label} ({keys.filter((row) => row.status === id).length})
              </option>
            ))}
            <option value="dynamic">Dynamic references ({dynamic.length})</option>
          </select>
        </label>
      </div>
      {mode === 'dynamic' && (
        <p>Each * marks an unknown part of a key. An unscoped * could match any key.</p>
      )}
      {!total && <p role="status">No matching results.</p>}
      <div className="repeat-list" key={mode + query}>
        {mode === 'dynamic' ? (
          <ResultPages rows={refs} label="references">
            {(ref) => (
              <article key={location(ref)}>
                <strong>{ref.prefix}*</strong>
                <code>{location(ref)}</code>
              </article>
            )}
          </ResultPages>
        ) : (
          <ResultPages rows={rows} label="keys">
            {(row) => (
              <article key={row.key}>
                <div>
                  <strong>{row.key}</strong>
                  <span>
                    {labels[row.status]}
                    {row.uses.length ? ' · ' + row.uses.length : ''}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label={'Manage ' + row.key}
                  onClick={() => manage(row.key)}
                >
                  Manage
                </button>
                {row.media && <small>Linked in Media Library</small>}
                {row.missing.length > 0 && <b>Missing in {row.missing.join(', ')}</b>}
                <ResultPages rows={row.uses} label="usages">
                  {(use) => <code key={location(use)}>{location(use)}</code>}
                </ResultPages>
              </article>
            )}
          </ResultPages>
        )}
      </div>
    </>
  )
}
