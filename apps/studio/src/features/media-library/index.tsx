export { MarketSettings } from './MarketSettings'
import MediaDiscovery from '../media-discovery'
import { MediaReport } from './MediaReport'
import LinkMedia from '../media-migration'
import { useEffect, useMemo, useState } from 'react'
import { Images, Plus, RefreshCw, X, ArrowLeft } from 'lucide-react'
import { useModalDialog } from '../../shared/useModalDialog'
import { mediaRequest } from '../../shared/catalog'
import { MediaForm } from '../media-form'
import { emptyFilter, libraryRows, readLibrary, type Snapshot } from './coverage'
import { Matrix } from './Matrix'
import './library.css'

const pageSize = 10
type Props = { locales: string[]; close: () => void; changed: () => void }
type Edit = { initialKey: string; locale: string }

export default function MediaLibrary({ locales, close, changed }: Props) {
  const [report, show] = useState<string>()
  const [migrating, migrate] = useState(false)
  const ref = useModalDialog()
  const [snapshot, setSnapshot] = useState<Snapshot>()
  const [error, fail] = useState('')
  const [loading, load] = useState(true)
  const [version, refresh] = useState(0)
  const [busy, wait] = useState(false)
  const [edit, select] = useState<Edit>()
  const [didSave, notify] = useState(false)
  const [filter, setFilter] = useState(emptyFilter)
  const [page, go] = useState(0)
  useEffect(() => {
    let active = true
    load(true)
    fail('')
    mediaRequest('list', {})
      .then(readLibrary)
      .then((data) => {
        if (active) setSnapshot(data)
      })
      .catch((e) => {
        if (active) fail(e instanceof Error ? e.message : 'Could not load media.')
      })
      .finally(() => {
        if (active) load(false)
      })
    return () => {
      active = false
    }
  }, [version])
  useEffect(() => {
    if (!loading)
      ref.current
        ?.querySelector<HTMLElement>(
          edit
            ? '.media-form input:not([readonly]), .media-form select:not(:disabled)'
            : 'input[type=search]',
        )
        ?.focus()
  }, [edit, loading, ref])
  const rows = useMemo(
    () => (snapshot ? libraryRows(snapshot, locales, filter) : []),
    [snapshot, locales, filter],
  )
  const codes = filter.locale ? [filter.locale] : locales
  function change(patch: Partial<typeof filter>) {
    setFilter({ ...filter, ...patch })
    go(0)
    notify(false)
  }
  function reload() {
    refresh((v) => v + 1)
    go(0)
  }
  function saved() {
    notify(true)
    select(undefined)
    reload()
    changed()
  }
  return (
    <dialog
      ref={ref}
      className="workspace-picker media-library"
      aria-label="Media Library"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) {
          if (edit) select(undefined)
          else close()
        }
      }}
    >
      {snapshot && report !== undefined && (
        <MediaReport
          name={report}
          locales={locales}
          snapshot={snapshot}
          close={() => show(undefined)}
        />
      )}
      {migrating && <LinkMedia locales={locales} close={() => migrate(false)} changed={saved} />}
      <div className="library-heading">
        <Images />
        <h2>Media Library</h2>
        {edit ? (
          <button type="button" disabled={busy} onClick={() => select(undefined)}>
            <ArrowLeft />
            Library
          </button>
        ) : (
          <>
            <button
              aria-label="Reload media"
              title="Reload media"
              disabled={loading}
              onClick={() => {
                notify(false)
                reload()
              }}
            >
              <RefreshCw />
            </button>
            <MediaDiscovery onSaved={saved} />
            <button disabled={loading || !!error} onClick={() => show('')}>
              Media Health
            </button>
            <button disabled={loading || !!error} onClick={() => migrate(true)}>
              Link selected uses
            </button>
            <button
              className="add-asset"
              disabled={loading || !!error}
              onClick={() => select({ initialKey: '', locale: filter.locale })}
            >
              <Plus />
              Add media
            </button>
          </>
        )}
        <button type="button" aria-label="Close media library" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      {loading ? (
        <p role="status">Loading media…</p>
      ) : error ? (
        <>
          <p role="alert">{error}</p>
          <p>Choose Discover media to scan your project and set up a new library.</p>
        </>
      ) : snapshot && edit ? (
        <MediaForm
          locales={locales}
          busy={busy}
          wait={wait}
          library={{ ...snapshot, ...edit, saved }}
        />
      ) : (
        <>
          <div className="library-filters">
            <input
              type="search"
              aria-label="Search media"
              placeholder="Search keys or paths"
              value={filter.query}
              onChange={(e) => change({ query: e.target.value })}
            />
            <select
              aria-label="Filter media type"
              value={filter.type}
              onChange={(e) => change({ type: e.target.value })}
            >
              <option value="">All types</option>
              {['image', 'video', 'audio', 'subtitles', 'document'].map((type) => (
                <option key={type} value={type}>
                  {type[0]?.toUpperCase() + type.slice(1)}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter language"
              value={filter.locale}
              onChange={(e) => change({ locale: e.target.value })}
            >
              <option value="">All languages</option>
              {locales.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
            <select
              aria-label="Filter coverage"
              value={filter.status}
              onChange={(e) => change({ status: e.target.value })}
            >
              <option value="">All coverage</option>
              <option value="shared">Shared</option>
              <option value="exact">Exact</option>
              <option value="fallback">Fallback</option>
              <option value="missing">Missing</option>
            </select>
          </div>
          <div className="library-summary">
            <span aria-live="polite">
              {didSave ? 'Media saved. ' : ''}
              {rows.length} {rows.length === 1 ? 'asset' : 'assets'}
            </span>
            {Object.values(filter).some(Boolean) && (
              <button onClick={() => change(emptyFilter)}>Clear filters</button>
            )}
          </div>
          {!rows.length && !Object.values(filter).some(Boolean) && (
            <p>Choose Discover media to find existing images, videos, audio and documents.</p>
          )}
          {!rows.length ? (
            <p>{Object.values(filter).some(Boolean) ? 'No matching media.' : 'No media yet.'}</p>
          ) : (
            <>
              <Matrix
                key={page}
                codes={codes}
                rows={rows.slice(page * pageSize, (page + 1) * pageSize)}
                select={select}
                compare={locales.length > 1 || snapshot?.markets?.length ? show : undefined}
              />
              <p>
                Select a language cell to add or edit a source. “From” shows the fallback language.
              </p>
              {rows.length > pageSize && (
                <div className="library-summary">
                  <button disabled={!page} onClick={() => go(page - 1)}>
                    Previous
                  </button>
                  Page {page + 1} of {Math.ceil(rows.length / pageSize)}
                  <button
                    disabled={(page + 1) * pageSize >= rows.length}
                    onClick={() => go(page + 1)}
                  >
                    Next
                  </button>
                </div>
              )}
            </>
          )}
        </>
      )}
    </dialog>
  )
}
