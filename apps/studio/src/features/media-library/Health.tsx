import { MarketBreakdown } from './MarketBreakdown'
import type { Snapshot } from './coverage'
import { useState, useEffect } from 'react'
import { mediaRequest } from '../../shared/catalog'
import type { HealthReport } from '../../../server/media/health'

export function Health({ snapshot, locales }: { snapshot: Snapshot; locales: string[] }) {
  const { revision } = snapshot
  const [report, set] = useState<HealthReport>()
  const [error, fail] = useState('')
  const [version, refresh] = useState(0)
  const [filter, choose] = useState('')
  const [query, search] = useState('')
  const [limit, more] = useState(30)
  useEffect(() => {
    let active = true
    mediaRequest('health', revision)
      .then((data) => {
        if (active) set(data as HealthReport)
      })
      .catch((e) => {
        if (active) fail(e instanceof Error ? e.message : 'Could not scan media.')
      })
    return () => {
      active = false
    }
  }, [revision, version])
  const scanning = !report && !error
  const matches = (value: string) => value.toLowerCase().includes(query.trim().toLowerCase())
  const issues =
    report?.issues.filter(
      (item) => (!filter || item.code === filter) && matches(item.key + ' ' + item.detail),
    ) ?? []
  const files =
    report?.files.filter((item) =>
      matches([item.key, item.source, item.market, item.locale].join(' ')),
    ) ?? []
  return (
    <>
      <div className="library-summary">
        {report && (
          <span>
            {report.scanned} files scanned · {report.dynamic} dynamic calls · {report.skipped}{' '}
            skipped · {report.ignored} ignored directories
          </span>
        )}
        {scanning && <p role="status">Scanning media…</p>}
        <button
          disabled={scanning}
          onClick={() => {
            set(undefined)
            fail('')
            choose('')
            more(30)
            refresh(version + 1)
          }}
        >
          Scan again
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
      {!error && !!snapshot.markets?.length && (
        <div hidden={scanning}>
          <MarketBreakdown snapshot={snapshot} locales={locales} />
        </div>
      )}
      {report && (
        <>
          {!!snapshot.markets?.length && <h3>Project findings · all markets</h3>}
          <p>
            Changes are measured from the first scan of each source in this session. Check possible
            unused keys and accessibility in the app before editing.
          </p>
          {!!(report.dynamic || report.skipped || report.ignored) && (
            <p>Usage is incomplete. Unused key suggestions are hidden.</p>
          )}
          <div className="media-options">
            <input
              type="search"
              aria-label="Search media report"
              placeholder="Search keys or paths"
              value={query}
              onChange={(e) => {
                search(e.target.value)
                more(30)
              }}
            />
            <select
              aria-label="Filter media findings"
              value={filter}
              onChange={(e) => {
                choose(e.target.value)
                more(30)
              }}
            >
              <option value="">All findings</option>
              {[...new Set(report.issues.map((issue) => issue.code))].sort().map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </div>
          <h3 aria-live="polite">Findings · {issues.length}</h3>
          {issues.slice(0, limit).map(({ key, code, detail }, index) => (
            <div className="media-finding" key={index}>
              <strong>{code}</strong>
              <code>{key}</code>
              <span>{detail}</span>
            </div>
          ))}
          {!filter && (
            <>
              <h3>Sources · {files.length}</h3>
              {files
                .slice(0, limit)
                .map(({ key, market, locale, bytes, width, height, source }, index) => (
                  <div className="media-finding" key={index}>
                    <strong>
                      {key} · {market && market + ' · '}
                      {locale}
                    </strong>
                    <code>{source}</code>
                    <span>
                      {bytes !== undefined
                        ? bytes.toLocaleString() + ' bytes'
                        : source.startsWith('/')
                          ? 'Unavailable'
                          : 'Remote · unchecked'}
                      {width && height ? ' · ' + width + ' × ' + height : ''}
                    </span>
                  </div>
                ))}
            </>
          )}
          {(issues.length > limit || (!filter && files.length > limit)) && (
            <button onClick={() => more(limit + 30)}>Show more</button>
          )}
        </>
      )}
    </>
  )
}
