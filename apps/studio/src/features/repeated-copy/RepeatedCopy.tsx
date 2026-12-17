import { FileReview, type Load } from '../file-review'
import { ResultPages } from '../../shared/ResultPages'
import { useState } from 'react'
import { ChevronRight } from 'lucide-react'
import type { CopyReport, CopyPreview } from '../../../server/setup/copyReview'

import './repeated.css'

type Item = CopyReport['items'][number]
type Props = {
  load?: Load
  report: CopyReport
  review: (input: object) => Promise<CopyPreview>
  apply: (token: string) => Promise<void>
  saved: (message: string) => void
  initial?: string
  visible?: Set<string>
  show?: (row: Item) => void
}
function eligible(item: Item) {
  return !!(item.canIntroduce || item.namespaces.length)
}
export function RepeatedCopy(props: Props) {
  const { report, initial } = props
  const [query, filter] = useState(initial ?? '')
  const [active, open] = useState(initial)
  const groups = new Map<string, Item[]>()
  for (const item of report.items) {
    if (item.excluded || !item.role) continue
    if (!groups.has(item.text)) groups.set(item.text, [])
    groups.get(item.text)!.push(item)
  }
  const repeated = [...groups]
    .filter(([, rows]) => rows.length > 1)
    .sort((a, b) => b[1].length - a[1].length)
  const group = active && groups.get(active)
  const visible = repeated.filter(([text]) =>
    text.toLowerCase().includes(query.trim().toLowerCase()),
  )
  return (
    <div className="repeat-copy">
      {report.limited && <p>Scan limit reached. Results are partial.</p>}
      {group && group.length > 1 ? (
        <Selection
          key={active}
          {...props}
          rows={group}
          back={() => {
            open(undefined)
            filter('')
          }}
        />
      ) : (
        <>
          <p>
            {repeated.length} repeated phrases in {report.scanned} scanned files. Skipped files or
            entries: {report.skipped}. Only exact plain JSX matches are grouped. Excluded text stays
            hidden.
          </p>
          {repeated.length > 0 && (
            <label>
              Filter repeated text
              <input value={query} onChange={(event) => filter(event.target.value)} />
            </label>
          )}
          <div className="repeat-groups">
            <ResultPages key={query} rows={visible} label="phrases">
              {([text, rows]) => (
                <button type="button" key={text} onClick={() => open(text)}>
                  <strong>{text}</strong> <span>{rows.length} occurrences</span>
                  <ChevronRight aria-hidden="true" />
                </button>
              )}
            </ResultPages>
          </div>
          {!visible.length && query && <p>No repeated text matches this filter.</p>}
        </>
      )}
    </div>
  )
}

function Selection({
  load,
  report,
  review,
  apply,
  saved,
  rows,
  visible,
  show,
  back,
}: Props & { rows: Item[]; back: () => void }) {
  const [ids, select] = useState<string[]>([])
  const [locale, setLocale] = useState(report.locales[0] ?? '')
  const [values, setValues] = useState<Record<string, string>>({})
  const [key, setKey] = useState('')
  const [preview, setPreview] = useState<CopyPreview>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const text = rows[0]!.text
  const selected = new Set(ids)
  const chosen = rows.filter((row) => selected.has(row.id))
  const matches = (chosen[0]?.matches[locale] ?? []).filter((key) =>
    chosen.every((row) => row.matches[locale]?.includes(key)),
  )
  const roles = new Map<string, string[]>()
  for (const row of rows) {
    if (!eligible(row) || !row.role) continue
    if (!roles.has(row.role)) roles.set(row.role, [])
    roles.get(row.role)!.push(row.id)
  }
  const count = ids.length
  async function submit(reuse?: string) {
    setBusy(true)
    setError('')
    try {
      if (preview) {
        await apply(preview.token)
        saved(
          'Linked ' + count + ' occurrence' + (count === 1 ? '' : 's') + ' to ' + preview.key + '.',
        )
      } else {
        setPreview(
          await review({
            ids,
            key: reuse ?? key,
            locale,
            ...(reuse ? { reuse: true } : { values: { ...values, [locale]: text } }),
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
    <fieldset disabled={busy}>
      <button type="button" onClick={back}>
        ← All repeated text
      </button>
      <h3>{text}</h3>
      {preview ? (
        <>
          <strong>
            {preview.reuse ? 'Reuse' : 'Create'} {preview.key}
          </strong>
          <FileReview token={preview.token} load={load} />
          {Object.entries(preview.values).map(([code, value]) => (
            <p key={code}>
              {code} · {value}
            </p>
          ))}
          <div className="repeat-list">
            <ResultPages rows={preview.changes} label="changes">
              {(change) => {
                const row = chosen.find((row) => row.id === change.id)!
                return (
                  <div className="repeat-diff" key={row.id}>
                    <strong>
                      {row.role} · {row.component}
                    </strong>
                    <code>
                      {row.path}:{row.line}:{row.column}
                    </code>
                    <pre>
                      <del>{change.before}</del>
                      <ins>{change.after}</ins>
                    </pre>
                  </div>
                )
              }}
            </ResultPages>
          </div>
          <p>
            This changes the selected occurrences{!preview.reuse && ' and creates one shared key'}.
            This action is outside setup undo.
          </p>
          <button type="button" onClick={() => setPreview(undefined)}>
            Edit selection
          </button>{' '}
          <button type="button" className="primary" onClick={() => submit()}>
            Apply {count} replacement{count === 1 ? '' : 's'}
          </button>
        </>
      ) : (
        <>
          <p>
            {count} of {rows.length} selected · {new Set(rows.map((r) => r.path)).size} files
          </p>
          <p>
            Choose only uses with the same meaning. A later edit to this key affects every use.
            Previews illustrate the element type without running the component.
          </p>
          {!locale && <p>Keep a supported setup before linking translations.</p>}
          {locale && roles.size > 0 && (
            <div className="repeat-actions">
              {[...roles].map(([role, group]) => (
                <button
                  type="button"
                  key={role}
                  disabled={group.every((id) => selected.has(id))}
                  onClick={() => select([...new Set([...ids, ...group])])}
                >
                  Select {role} ({group.length})
                </button>
              ))}
              <button type="button" disabled={!count} onClick={() => select([])}>
                Clear selection
              </button>
            </div>
          )}
          <div className="repeat-list">
            <ResultPages rows={rows} label="occurrences">
              {(row) => (
                <div key={row.id}>
                  <label className="repeat-row">
                    <input
                      type="checkbox"
                      disabled={!locale || !eligible(row)}
                      checked={selected.has(row.id)}
                      onChange={(e) =>
                        select(
                          e.target.checked ? [...ids, row.id] : ids.filter((id) => id !== row.id),
                        )
                      }
                    />
                    <span>
                      <strong>
                        {row.role} · {row.component ?? 'JSX'}
                      </strong>
                      <code>
                        {row.path}:{row.line}:{row.column}
                      </code>
                      <small>
                        {row.canIntroduce
                          ? 'Add translator'
                          : row.namespaces.length
                            ? 'Namespace · ' + row.namespaces.map((n) => n || 'root').join(', ')
                            : 'Manual integration required'}
                      </small>
                    </span>
                    <span aria-hidden="true" className="repeat-sample" data-role={row.role}>
                      {text}
                    </span>
                  </label>
                  {visible?.has(row.occurrence) && (
                    <button type="button" onClick={() => show?.(row)}>
                      Show in current view
                    </button>
                  )}
                </div>
              )}
            </ResultPages>
          </div>
          {locale && (
            <>
              <label>
                Original language
                <select
                  value={locale}
                  onChange={(e) => {
                    setLocale(e.target.value)
                    setValues({})
                  }}
                >
                  {report.locales.map((code) => (
                    <option key={code}>{code}</option>
                  ))}
                </select>
              </label>
              {matches.map((key) => (
                <button key={key} type="button" onClick={() => submit(key)}>
                  Reuse {key}
                </button>
              ))}
              <label>
                Shared key
                <input
                  value={key}
                  onChange={(e) => setKey(e.target.value)}
                  placeholder="actions.send"
                />
              </label>
              {report.locales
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
                className="primary"
                disabled={
                  !count ||
                  !key.trim() ||
                  report.locales.some((code) => code !== locale && !values[code]?.trim())
                }
                onClick={() => submit()}
              >
                Review {count} occurrence{count === 1 ? '' : 's'}
              </button>
            </>
          )}
        </>
      )}
      {error && <p role="alert">{error}</p>}
    </fieldset>
  )
}
