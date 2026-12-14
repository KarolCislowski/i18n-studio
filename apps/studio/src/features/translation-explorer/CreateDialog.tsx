import { useEffect, useRef, useState } from 'react'
import { languages } from '../../shared/languages'
import { createMessage } from '../../shared/catalog'

export type NewMessage = { key: string; locale: string }

export type CreateDraft = NewMessage & { sourceText?: string }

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
  const [value, setValue] = useState(initial.sourceText ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  async function submit() {
    setBusy(true)
    setError('')
    try {
      await createMessage(locale, key, value)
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
          void submit()
        }}
      >
        <h2 id="create-title">{initial.key ? 'Add translation' : 'Add key'}</h2>
        {initial.sourceText && (
          <p className="source-hint">
            This creates a catalog entry. Replace the hardcoded text in your component to use the
            new key.
          </p>
        )}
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
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={onCancel}>
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            Create
          </button>
        </footer>
      </form>
    </dialog>
  )
}
