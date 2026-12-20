import { SourceComparison } from '../../shared/SourceChange'
import { useModalDialog } from '../../shared/useModalDialog'
import { useState } from 'react'
import { createPortal } from 'react-dom'
import { Plus, Trash2 } from 'lucide-react'
import { languageName } from '../../shared/languages'
import { isStatus, statuses, type Term } from '../../shared/metadata'
import { requestMetadata, type MetadataSession } from '../../shared/catalog'

type Props = {
  savedText: string
  onReload: (next: MetadataSession) => void
  session: MetadataSession
  messageKey: string
  locale: string
  revision: string
  dirty: boolean
  onClose: () => void
  onSaved: (next: MetadataSession) => void
}
export function MetadataDialog({
  session,
  savedText,
  onReload,
  messageKey,
  locale,
  revision,
  dirty,
  onClose,
  onSaved,
}: Props) {
  const ref = useModalDialog()
  const [current, setCurrent] = useState(session)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const { value } = current
  const { description, tone, usage, limit, review, terms } = value
  function update(patch: Partial<typeof value>) {
    setCurrent({ ...current, value: { ...value, ...patch } })
    setError('')
  }
  function editTerm(index: number, change: Partial<Term>) {
    update({ terms: terms.map((term, i) => (i === index ? { ...term, ...change } : term)) })
  }
  async function submit(reload = false) {
    if (busy) return
    setBusy(true)
    try {
      const next = await requestMetadata(locale, messageKey, revision, reload ? undefined : current)
      if (reload) {
        onReload(next)
        setCurrent(next)
        setError('')
      } else onSaved(next)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save metadata.')
    } finally {
      setBusy(false)
    }
  }
  return createPortal(
    <dialog
      className="metadata"
      ref={ref}
      aria-labelledby="metadata-title"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) onClose()
      }}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault()
          void submit()
        }}
      >
        <h2 id="metadata-title">Context &amp; glossary</h2>
        <code>{messageKey}</code>
        <fieldset disabled={busy}>
          <legend>Shared across languages</legend>
          <label>
            Description
            <textarea
              rows={2}
              placeholder="What does this message mean?"
              maxLength={2000}
              value={description}
              onChange={(event) => update({ description: event.target.value })}
            />
          </label>
          <label>
            Usage
            <input
              placeholder="Where does it appear?"
              maxLength={1000}
              value={usage}
              onChange={(event) => update({ usage: event.target.value })}
            />
          </label>
          <div className="metadata-pair">
            <label>
              Tone
              <input
                placeholder="Friendly"
                maxLength={100}
                value={tone}
                onChange={(event) => update({ tone: event.target.value })}
              />
            </label>
            <label>
              Character limit
              <input
                placeholder="No limit"
                type="number"
                min={1}
                value={limit ?? ''}
                onChange={(event) =>
                  update({ limit: event.target.value ? Number(event.target.value) : null })
                }
              />
            </label>
          </div>
          <small>Counts source characters, including ICU syntax. Limits are advisory.</small>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>{languageName(locale)} review</legend>
          {current.change && (
            <>
              <strong>Source changed</strong>
              <SourceComparison change={current.change} />
            </>
          )}
          <div className="saved-translation" lang={locale} dir="auto">
            {savedText}
          </div>
          <label>
            Review status
            <select
              disabled={dirty}
              value={review}
              onChange={(event) => {
                if (isStatus(event.target.value)) update({ review: event.target.value })
              }}
            >
              {statuses.map((status) => (
                <option key={status}>{status}</option>
              ))}
            </select>
          </label>
          {dirty && <small>Save the translation before changing its review status.</small>}
        </fieldset>
        <fieldset disabled={busy}>
          <legend>{languageName(locale)} glossary</legend>
          <small>These terms apply to all keys in this language.</small>
          {terms.map(({ avoid, preferred }, index) => (
            <div key={index} className="term-row">
              <label>
                Avoid
                <input
                  required
                  value={avoid}
                  onChange={(event) => editTerm(index, { avoid: event.target.value })}
                />
              </label>
              <label>
                Preferred term
                <input
                  required
                  value={preferred}
                  onChange={(event) => editTerm(index, { preferred: event.target.value })}
                />
              </label>
              <button
                aria-label={'Remove term ' + (index + 1)}
                type="button"
                onClick={() => update({ terms: terms.filter((_, i) => i !== index) })}
              >
                <Trash2 />
              </button>
            </div>
          ))}
          <button
            type="button"
            className="add-term"
            onClick={() => update({ terms: [...terms, { avoid: '', preferred: '' }] })}
          >
            <Plus />
            Add term
          </button>
        </fieldset>
        {error && (
          <div>
            <p role="alert">{error}</p>
            <button disabled={busy} type="button" onClick={() => void submit(true)}>
              Discard draft and reload
            </button>
          </div>
        )}
        <footer>
          <button disabled={busy} type="button" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" disabled={busy}>
            Save metadata
          </button>
        </footer>
      </form>
    </dialog>,
    document.body,
  )
}
