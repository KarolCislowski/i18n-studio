import { KeyInput } from './KeyInput'
import type { Candidate } from '../../shared/candidate'
import { useEffect, useRef, useState } from 'react'
import { languages } from '../../shared/languages'
import { reviewChanges, applyChanges, type Review, type CatalogRow } from '../../shared/catalog'

export type NewMessage = { key: string; locale: string }

export type CreateDraft = NewMessage & { candidate?: Candidate }

export function CreateDialog({
  initial,
  rows,
  onCancel,
  onCreated,
}: {
  initial: CreateDraft
  rows: CatalogRow[]
  onCancel: () => void
  onCreated: (entry: CatalogRow) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [key, setKey] = useState(initial.key)
  const [drafts, setDrafts] = useState<Record<string, string>>({
    [initial.locale]: initial.candidate?.text ?? '',
  })
  const location = initial.candidate?.location
  const [replace, setReplace] = useState(Boolean(location))
  const codes = initial.key
    ? [initial.locale]
    : [initial.locale, ...Object.keys(languages).filter((code) => code !== initial.locale)]
  const existing = replace ? (rows.find((row) => row.key === key)?.values ?? {}) : {}
  const values = Object.fromEntries(
    Object.entries(drafts).filter(([code, text]) => !Object.hasOwn(existing, code) && text.trim()),
  )
  const hasExisting = Object.keys(existing).length > 0
  const reuse = hasExisting && !Object.keys(values).length
  const action = reuse ? 'Use existing key' : replace ? 'Create & replace' : 'Create'
  const [review, setReview] = useState<Review | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  async function submit(preview: boolean) {
    setBusy(true)
    setError('')
    try {
      if (!hasExisting && !Object.keys(values).length)
        throw new Error('Enter at least one translation.')
      const input = { key, values, existing, ...(location && replace ? { location } : {}) }
      const plan = review ?? (await reviewChanges(input))
      if (preview) {
        setReview(plan)
        setBusy(false)
        return
      }
      onCreated(await applyChanges(input, plan))
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not create the translation.')
      setBusy(false)
    }
  }
  return (
    <dialog
      ref={ref}
      aria-labelledby="create-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onCancel()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit(false)
        }}
      >
        <h2 id="create-title">{initial.key ? 'Add translation' : 'Add key'}</h2>
        {location && (
          <p className="source-path">
            {location.path}:{location.line}
          </p>
        )}
        <fieldset disabled={busy || !!review}>
          <KeyInput
            value={key}
            onChange={setKey}
            rows={rows}
            readOnly={Boolean(initial.key) || !!review || busy}
          />
          {!review && (
            <>
              {codes.length > 1 && (
                <p className="source-hint">
                  Enter one or more translations. Blank languages can be added later.
                </p>
              )}
              <div className="translation-fields">
                {codes.map((code) => {
                  const saved = Object.hasOwn(existing, code)
                  return (
                    <label key={code}>
                      <span>
                        {languages[code]}{' '}
                        <small>
                          {code.toUpperCase()}
                          {saved ? ' · Saved' : ''}
                        </small>
                      </span>
                      <textarea
                        aria-label={languages[code] + ' translation'}
                        lang={code}
                        rows={3}
                        readOnly={saved}
                        value={saved ? existing[code] : (drafts[code] ?? '')}
                        onChange={(event) => setDrafts({ ...drafts, [code]: event.target.value })}
                      />
                    </label>
                  )
                })}
              </div>
            </>
          )}
          {location && !review && (
            <label className="replace-source">
              <input
                type="checkbox"
                checked={replace}
                onChange={(event) => setReplace(event.target.checked)}
              />
              Replace text in component
            </label>
          )}
        </fieldset>
        {hasExisting && <p className="source-hint">Existing translations will stay unchanged.</p>}
        {initial.candidate && !replace && (
          <p className="source-hint">Only the catalog entries will be created.</p>
        )}
        {review && (
          <div className="change-preview">
            <h3>Component</h3>
            <pre>
              <del>{review.before}</del>
              <ins>{review.after}</ins>
            </pre>
            {Object.entries(values).map(([code, text]) => (
              <div key={code}>
                <h3>{code}.json</h3>
                <pre>
                  <ins>
                    {key} = {JSON.stringify(text)}
                  </ins>
                </pre>
              </div>
            ))}
          </div>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          {review ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setReview(null)
                setError('')
              }}
            >
              Back
            </button>
          ) : (
            replace && (
              <button
                type="button"
                className="preview-changes"
                disabled={busy}
                onClick={(event) => {
                  if (event.currentTarget.form?.reportValidity()) void submit(true)
                }}
              >
                Preview changes
              </button>
            )
          )}
          <button type="submit" disabled={busy}>
            {review ? 'Apply changes' : action}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
