import type { Candidate } from '../../shared/candidate'
import { useEffect, useRef, useState } from 'react'
import { languages } from '../../shared/languages'
import { createMessage, reviewChanges, applyChanges, type Review } from '../../shared/catalog'

export type NewMessage = { key: string; locale: string }

export type CreateDraft = NewMessage & { candidate?: Candidate }

export function CreateDialog({
  initial,
  onCancel,
  onCreated,
}: {
  initial: CreateDraft
  onCancel: () => void
  onCreated: (entry: NewMessage, value: string) => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const [key, setKey] = useState(initial.key)
  const [locale, setLocale] = useState(initial.locale)
  const [value, setValue] = useState(initial.candidate?.text ?? '')
  const location = initial.candidate?.location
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
      if (location && preview) {
        setReview(await reviewChanges({ location, locale, key, value }))
        setBusy(false)
        return
      }
      if (location && review) await applyChanges({ location, locale, key, value }, review)
      else await createMessage(locale, key, value)
      onCreated({ key, locale }, value)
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
          const button =
            event.nativeEvent instanceof SubmitEvent ? event.nativeEvent.submitter : null
          void submit(button?.getAttribute('value') === 'preview')
        }}
      >
        <h2 id="create-title">{initial.key ? 'Add translation' : 'Add key'}</h2>
        {location && (
          <p className="source-path">
            {location.path}:{location.line}
          </p>
        )}
        {initial.candidate && !review && (
          <p className="source-hint">
            Create saves only the catalog entry.
            {location && ' Preview changes to also replace the text in your component.'}
          </p>
        )}
        <fieldset disabled={busy || !!review}>
          <label>
            Key
            <input
              required
              maxLength={512}
              placeholder="views.cart.empty.title"
              readOnly={Boolean(initial.key)}
              value={key}
              onChange={(event) => setKey(event.target.value)}
            />
          </label>
          <label>
            Language
            <select
              value={locale}
              disabled={Boolean(initial.key)}
              onChange={(event) => setLocale(event.target.value)}
            >
              {Object.entries(languages).map(([code, name]) => (
                <option key={code} value={code}>
                  {name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Translation
            <textarea
              required
              lang={locale}
              rows={3}
              value={value}
              onChange={(event) => setValue(event.target.value)}
            />
          </label>
        </fieldset>
        {review && (
          <div className="change-preview">
            <h3>Component</h3>
            <pre>
              <del>{review.before}</del>
              <ins>{review.after}</ins>
            </pre>
            <h3>{locale}.json</h3>
            <pre>
              <ins>
                {key} = {JSON.stringify(value)}
              </ins>
            </pre>
            <p className="source-hint">
              This adds one language. Check other languages under Missing.
            </p>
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
            location && (
              <button type="submit" value="preview" disabled={busy}>
                Preview changes
              </button>
            )
          )}
          <button type="submit" disabled={busy}>
            {review ? 'Apply changes' : 'Create'}
          </button>
        </footer>
      </form>
    </dialog>
  )
}
