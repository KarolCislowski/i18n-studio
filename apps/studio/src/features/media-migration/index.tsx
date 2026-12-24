import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { mediaRequest } from '../../shared/catalog'
import { useModalDialog } from '../../shared/useModalDialog'
import { FileReview } from '../file-review'
import type { MediaManifest } from '../media'
import './link.css'

type Target = { type: string; source: string; locale: string }
type Props = { target?: Target; locales: string[]; close: () => void; changed: () => void }
type Row = {
  path: string
  line: number
  component: string
  attribute: string
  offset: number
  key?: string
  source: string
  type: string
}
type Report = { id: string; manifest: MediaManifest; rows: Row[] }
function message(error: unknown) {
  return error instanceof Error ? error.message : 'Could not link media.'
}

export default function LinkMedia({ target, locales, close, changed }: Props) {
  const ref = useModalDialog()
  const [report, setReport] = useState<Report>()
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)
  const [index, select] = useState(-1)
  const [locale, setLocale] = useState(target?.locale ?? locales[0])
  const [mode, setMode] = useState('localized')
  const [key, setKey] = useState('')
  const [token, review] = useState('')
  const entry = mode === 'reuse' ? report?.manifest[key] : undefined
  const row = report?.rows[index]
  const keys = Object.keys(report?.manifest ?? {}).filter(
    (name) => report?.manifest[name]?.type === row?.type,
  )
  useEffect(() => {
    let active = true
    mediaRequest('discovery', { action: 'migrate', ...target })
      .then((data) => {
        if (active) setReport(data as Report)
      })
      .catch((e) => {
        if (active) fail(message(e))
      })
    return () => {
      active = false
    }
  }, [target])
  async function submit() {
    wait(true)
    fail('')
    try {
      if (token) {
        await mediaRequest('discovery', { action: 'saveLink', token })
        close()
        changed()
        return
      }
      const result = (await mediaRequest('discovery', {
        action: 'link',
        id: report?.id,
        index,
        key,
        mode,
        locale,
      })) as { token: string }
      review(result.token)
    } catch (e) {
      fail(message(e))
      review('')
    } finally {
      wait(false)
    }
  }
  return createPortal(
    <dialog
      className="workspace-picker link-media"
      ref={ref}
      aria-label="Link media"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <h2>Link media</h2>
      {target && <p>{target.source || 'Unsupported media URL'}</p>}
      {!report && !error && <p role="status">Finding source files…</p>}
      {report && !report.rows.length && (
        <p>
          {target
            ? 'No matching literal src found.'
            : 'No current selections. Select uses in Discover media first.'}{' '}
          For dynamic sources or custom components, resolve the key in the parent and pass the
          resolved URL as a prop.
        </p>
      )}
      {report && report.rows.length > 0 && !token && (
        <>
          <p>
            Choose one source. A URL may appear in several components. Confirm that the selected
            component forwards src.
          </p>
          <fieldset disabled={busy}>
            <legend>Matching references</legend>
            {report.rows.map((item, i) => (
              <label key={i}>
                <input
                  type="radio"
                  name="occurrence"
                  checked={i === index}
                  onChange={() => {
                    select(i)
                    const existing =
                      item.key ??
                      Object.keys(report.manifest).find((k) => {
                        const entry = report.manifest[k]
                        return (
                          entry?.type === item.type &&
                          (entry.shared === item.source ||
                            Object.values(entry.variants ?? {}).includes(item.source))
                        )
                      })
                    setKey(existing ?? '')
                    setMode(existing ? 'reuse' : 'localized')
                    fail('')
                  }}
                />
                {item.path}:{item.line} · offset {item.offset} · {item.component} · {item.attribute}{' '}
                · {item.source} {item.key && '→ ' + item.key}
              </label>
            ))}
          </fieldset>
          {row && (
            <>
              <label>
                Link as
                <select
                  disabled={busy}
                  value={mode}
                  onChange={(event) => {
                    setMode(event.target.value)
                    setKey('')
                  }}
                >
                  <option value="localized">New localized media</option>
                  <option value="shared">New universal media</option>
                  <option value="reuse" disabled={!keys.length}>
                    Existing media
                  </option>
                </select>
              </label>
              <label>
                Media key
                {mode === 'reuse' ? (
                  <select disabled={busy} value={key} onChange={(e) => setKey(e.target.value)}>
                    <option value="">Choose a key</option>
                    {keys.map((k) => (
                      <option key={k}>{k}</option>
                    ))}
                  </select>
                ) : (
                  <input
                    disabled={busy}
                    value={key}
                    onChange={(e) => setKey(e.target.value)}
                    placeholder="home.hero"
                  />
                )}
              </label>
              {entry &&
                (entry.shared !== undefined ? (
                  <p>All languages · {entry.shared}</p>
                ) : (
                  Object.entries(entry.variants ?? {}).map(([code, url]) => (
                    <p key={code}>
                      {code} · {url}
                    </p>
                  ))
                ))}
              {mode === 'localized' && (
                <label>
                  Source language
                  <select
                    disabled={busy}
                    value={locale}
                    onChange={(e) => setLocale(e.target.value)}
                  >
                    {locales.map((code) => (
                      <option key={code}>{code}</option>
                    ))}
                  </select>
                </label>
              )}
              <p>
                The original URL stays as a fallback. For shared packages or dynamic expressions,
                pass the resolved URL from the app.
              </p>
            </>
          )}
        </>
      )}
      {token && <FileReview token={token} />}
      {error && <p role="alert">{error}</p>}
      <footer>
        <button disabled={busy} onClick={close}>
          Cancel
        </button>
        {token && (
          <button disabled={busy} onClick={() => review('')}>
            Back
          </button>
        )}
        {row && (
          <button className="link-action" disabled={busy || !key} onClick={submit}>
            {token ? 'Apply changes' : 'Preview changes'}
          </button>
        )}
      </footer>
    </dialog>,
    document.body,
  )
}
