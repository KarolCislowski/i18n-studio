import { useState } from 'react'
import type { CopyPreview, CopyReport } from '../../../server/setup/copyReview'

type Item = CopyReport['items'][number]
type Action = 'scan' | 'review-copy' | 'apply-copy'
type Session = { token: string; revision: string }
async function request(session: Session, action: Action, data: object) {
  const response = await fetch('/api/setup/' + action, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Studio-Session': session.token,
      'X-Studio-Revision': session.revision,
    },
    body: JSON.stringify(data),
  })
  if (response.status === 412) throw Error('Setup changed. Reload this page.')
  if (response.status === 413) throw Error('The review exceeds 16 KiB. Shorten the translations.')
  const result = await response.json()
  if (!response.ok)
    throw Error(
      result.error ??
        (action === 'scan'
          ? 'Cannot scan this project. Check that TypeScript is installed and catalogs are readable.'
          : 'The change is unavailable. Scan again and review the current files.'),
    )
  return result
}

export default function ProjectScan(session: Session) {
  const [report, setReport] = useState<CopyReport>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [selected, select] = useState<Item>()
  const [page, setPage] = useState(0)
  const [saved, setSaved] = useState('')
  async function scan(message = '') {
    setBusy(true)
    setError('')
    select(undefined)
    setReport(undefined)
    setPage(0)
    setSaved(message)
    try {
      setReport(await request(session, 'scan', {}))
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  const items = report?.items ?? []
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
      {saved && <p role="status">{saved}</p>}
      {error && <p role="alert">{error}</p>}
      {report && (
        <>
          <p>
            {items.length} candidates in {report.scanned} scanned files. Skipped files or entries:{' '}
            {report.skipped}.
          </p>
          {report.limited && <p className="warning">Scan limit reached. Results are partial.</p>}
          {!report.locales.length && (
            <p>
              Keep a supported setup to review JSX replacements. Other text needs manual
              integration.
            </p>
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
                aria-expanded={selected === item}
                onClick={() => select(selected === item ? undefined : item)}
              >
                {item.text}
              </button>
              <code>
                {item.path}:{item.line}
              </code>
              {selected === item &&
                (item.namespaces.length && report.locales.length ? (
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
            Available namespaces: {item.namespaces.map((name) => name || 'root').join(', ')}. Review
            the meaning before reusing a key.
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
