import { NativeReferences } from './NativeReferences'
import { FileReview, FileHistory } from '../file-review'
import { RepeatedCopy, ScanSummary, useProjectScan, ScanStatus } from '../repeated-copy'
import { request, type Session } from './setupRequest'
import { useState, useCallback } from 'react'
import type { CopyPreview, CopyReport } from '../../../server/setup/copyReview'

type Item = CopyReport['items'][number]
export default function ProjectScan(session: Session) {
  const loadFiles = useCallback(
    (input: object) => request(session, 'file-review', input),
    [session.token, session.revision],
  )
  const task = useProjectScan()
  const { report } = task
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selected, select] = useState<Item>()
  const [page, setPage] = useState(0)
  const [showExcluded, setShowExcluded] = useState(false)
  const [saved, setSaved] = useState('')
  async function scan(message = '') {
    setBusy(true)
    setError('')
    select(undefined)
    setPage(0)
    setSaved(message)
    await task.start(session)
    setBusy(false)
  }
  async function toggle(item: Item) {
    setBusy(true)
    setError('')
    try {
      await request(session, 'exclude-copy', { id: item.id, excluded: !item.excluded })
      setShowExcluded(false)
      await scan(item.excluded ? 'Restored for translation.' : 'Excluded from translation.')
    } catch (e) {
      setError((e as Error).message)
      setBusy(false)
    }
  }
  const all = report?.items ?? []
  const hidden = all.filter((item) => item.excluded)
  const viewingExcluded = showExcluded && hidden.length > 0
  const items = viewingExcluded ? hidden : all.filter((item) => !item.excluded)
  const counts = new Map<string, number>()
  for (const item of items) counts.set(item.text, (counts.get(item.text) ?? 0) + 1)
  const filtered = items.filter((item) =>
    [item.path, item.text, item.kind].some((part) =>
      part.toLowerCase().includes(query.trim().toLowerCase()),
    ),
  )
  const size = 12
  return (
    <section
      className="file-preview project-scan"
      aria-label="Project text"
      onKeyDown={(e) => {
        if (e.key === 'Enter' && e.target instanceof HTMLInputElement) e.preventDefault()
      }}
    >
      <strong>Find untranslated text</strong>
      <p>Look for text in local JS, TS and JSX files. Scanning leaves files unchanged.</p>
      <button type="button" disabled={busy} onClick={() => scan()}>
        {busy ? 'Scanning…' : 'Scan project text'}
      </button>
      <FileHistory load={loadFiles} changed={() => void scan()} />
      <ScanStatus scan={task} />
      {saved && <p role="status">{saved}</p>}
      {error && <p role="alert">{error}</p>}
      {report && (
        <>
          <p>
            {all.length - hidden.length} candidates in {report.scanned} scanned files. Skipped files
            or entries: {report.skipped}.
          </p>
          <ScanSummary report={report} />
          {report.i18next && <NativeReferences references={report.i18next} />}
          {report.limited && <p className="warning">Scan limit reached. Results are partial.</p>}
          {!report.locales.length && (
            <p>
              Keep a supported setup to review JSX replacements. Other text needs manual
              integration.
            </p>
          )}
          {!viewingExcluded && [...counts.values()].some((count) => count > 1) && (
            <details>
              <summary>Review repeated text</summary>
              <RepeatedCopy
                load={(input) => request(session, 'file-review', input)}
                report={report}
                review={(input) => request(session, 'review-copy', input)}
                apply={({ token }) => request(session, 'apply-copy', { token })}
                saved={scan}
              />
            </details>
          )}
          {hidden.length > 0 && (
            <button
              type="button"
              onClick={() => {
                setShowExcluded(!viewingExcluded)
                setPage(0)
                select(undefined)
                setQuery('')
              }}
            >
              {viewingExcluded ? 'Show candidates' : 'Show excluded (' + hidden.length + ')'}
            </button>
          )}
          {items.length > 0 && (
            <div className="fields">
              <label>
                Filter by text, file or category
                <input
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value)
                    select(undefined)
                    setPage(0)
                  }}
                />
              </label>
            </div>
          )}
          {filtered.slice(page * size, (page + 1) * size).map((item) => (
            <div key={item.id} className="candidate">
              <small>
                {item.kind}{' '}
                {counts.get(item.text)! > 1 && <span>{counts.get(item.text)} occurrences</span>}
              </small>
              <button
                type="button"
                disabled={busy}
                aria-expanded={item.excluded ? undefined : selected === item}
                aria-label={item.excluded ? 'Restore ' + item.text : undefined}
                onClick={() =>
                  item.excluded ? toggle(item) : select(selected === item ? undefined : item)
                }
              >
                {item.excluded && 'Restore · '}
                {item.text}
              </button>
              <code>
                {item.path}:{item.line}
              </code>
              {selected === item && (
                <button type="button" disabled={busy} onClick={() => toggle(item)}>
                  Exclude from translation
                </button>
              )}
              {selected === item &&
                ((item.canIntroduce || item.namespaces.length) && report.locales.length ? (
                  <Replacement
                    session={session}
                    item={item}
                    locales={report.locales}
                    onSaved={scan}
                  />
                ) : (
                  <p>
                    {item.plain && report.locales.length
                      ? 'No unique next-intl translator is in scope. Add a translator to the component and scan again.'
                      : 'Review manually. Preserve formatting, dynamic values and accessibility when translating this text.'}
                  </p>
                ))}
            </div>
          ))}
          {items.length > 0 && !filtered.length && <p>No matching text.</p>}
          {filtered.length > size && (
            <div className="quick">
              <button type="button" disabled={!page} onClick={() => setPage(page - 1)}>
                Previous results
              </button>
              <span>
                {page + 1} / {Math.ceil(filtered.length / size)}
              </span>
              <button
                type="button"
                disabled={(page + 1) * size >= filtered.length}
                onClick={() => setPage(page + 1)}
              >
                Next results
              </button>
            </div>
          )}
        </>
      )}
    </section>
  )
}

function Replacement({
  session,
  item,
  locales,
  onSaved,
}: {
  session: Session
  item: Item
  locales: string[]
  onSaved: (message: string) => void
}) {
  const [key, setKey] = useState(
    item.namespaces.length === 1 && item.namespaces[0] ? item.namespaces[0] + '.' : '',
  )
  const [locale, setLocale] = useState(locales[0]!)
  const [values, setValues] = useState<Record<string, string>>({})
  const [preview, setPreview] = useState<CopyPreview>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(reuse?: string) {
    setBusy(true)
    setError('')
    try {
      if (preview) {
        await request(session, 'apply-copy', { token: preview.token })
        onSaved('Applied ' + preview.key + '.')
      } else {
        setPreview(
          await request(session, 'review-copy', {
            id: item.id,
            key: reuse ?? key,
            locale,
            ...(reuse ? { reuse: true } : { values: { ...values, [locale]: item.text } }),
          }),
        )
      }
    } catch (e) {
      setError((e as Error).message)
      setPreview(undefined)
    } finally {
      setBusy(false)
    }
  }
  return (
    <fieldset disabled={busy} className="fields">
      <legend>Replace this occurrence</legend>
      {preview ? (
        <>
          <strong>
            {preview.reuse ? 'Reuse' : 'Create'} {preview.key}
          </strong>
          <FileReview
            token={preview.token}
            load={(input) => request(session, 'file-review', input)}
          />
          <pre>{preview.before}</pre>
          <pre>{preview.after}</pre>
          {Object.entries(preview.values).map(([code, text]) => (
            <div key={code}>
              {code} · {text}
            </div>
          ))}
          <p>
            This edits the component{!preview.reuse && ' and catalogs'} outside setup undo. Keep a
            version control checkpoint.
          </p>
          <button type="button" onClick={() => setPreview(undefined)}>
            Edit replacement
          </button>
          <button type="button" className="primary" onClick={() => submit()}>
            Apply replacement
          </button>
        </>
      ) : (
        <>
          <p>
            {item.canIntroduce
              ? 'The review will include a new translator.'
              : 'Available namespaces: ' +
                item.namespaces.map((name) => name || 'root').join(', ') +
                '.'}{' '}
            Review the meaning before reusing a key.
          </p>
          <label>
            Original language
            <select
              value={locale}
              onChange={(e) => {
                setLocale(e.target.value)
                setValues({})
              }}
            >
              {locales.map((code) => (
                <option key={code}>{code}</option>
              ))}
            </select>
          </label>
          {item.matches[locale]?.map((match) => (
            <button key={match} type="button" onClick={() => submit(match)}>
              Reuse {match}
            </button>
          ))}
          <label>
            Translation key
            <input value={key} placeholder="cart.title" onChange={(e) => setKey(e.target.value)} />
          </label>
          {locales
            .filter((code) => code !== locale)
            .map((code) => (
              <label key={code}>
                Translation ({code})
                <input
                  value={values[code] ?? ''}
                  onChange={(e) => setValues({ ...values, [code]: e.target.value })}
                />
              </label>
            ))}
          <button
            type="button"
            disabled={
              !key.trim() || locales.some((code) => code !== locale && !values[code]?.trim())
            }
            onClick={() => submit()}
          >
            Review replacement
          </button>
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}
