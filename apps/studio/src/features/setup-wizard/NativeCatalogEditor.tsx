import { useState, useMemo } from 'react'
import type { setupChanges } from '../../../server/setup/changes'
import { request, type Session } from './setupRequest'

export type Resource = ReturnType<ReturnType<typeof setupChanges>['resource']>
type Props = {
  initial: Resource
  session: Session
  lock: (locked: boolean) => void
  close: () => void
}

function label(segments: string[]) {
  return segments.map((part) => (/^[\w-]+$/.test(part) ? part : JSON.stringify(part))).join(' / ')
}

export function NativeCatalogEditor({ initial, session, lock, close }: Props) {
  const [file, setFile] = useState(initial)
  const [draft, setDraft] = useState(new Map<number, string>())
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [shown, setShown] = useState(100)
  const matches = useMemo(
    () =>
      file.entries
        .map(({ segments, value }, index) => ({ name: label(segments), value, index }))
        .filter(({ name, value }) =>
          (name + ' ' + value).toLowerCase().includes(query.toLowerCase()),
        ),
    [file, query],
  )
  function change(index: number, value: string) {
    const updated = new Map(draft)
    if (file.entries[index]?.value === value) updated.delete(index)
    else updated.set(index, value)
    setDraft(updated)
    setStatus('')
    lock(updated.size > 0)
  }
  async function apply(action: 'save' | 'undo') {
    lock(true)
    setError('')
    setBusy(true)
    setStatus('')
    try {
      const edits = Array.from(draft, ([index, value]) => ({ index, value }))
      setFile(await request(session, 'resource', { action, revision: file.revision, edits }))
      setDraft(new Map())
      setQuery('')
      setStatus(action === 'save' ? 'Translations saved.' : 'Previous file restored.')
      lock(false)
    } catch (e) {
      setError((e as Error).message)
      lock(draft.size > 0)
    } finally {
      setBusy(false)
    }
  }
  return (
    <section className="resource-preview native-editor">
      <h3>{file.path}</h3>
      <p>
        Keep placeholders unchanged. Each plural or context variant has its own key. Undo is
        available for the last save while this file stays open.
      </p>
      <label>
        Filter by key or saved text
        <input
          type="search"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value)
            setShown(100)
          }}
        />
      </label>
      <div role="region" aria-label="Translations" tabIndex={0}>
        {matches.slice(0, shown).map(({ index, name, value }) => (
          <label key={index}>
            <code>{name}</code>
            <textarea
              disabled={busy}
              aria-label={'Translation for ' + name}
              value={draft.get(index) ?? value}
              onChange={(event) => change(index, event.target.value)}
            />
          </label>
        ))}
        {!matches.length && <p>No matching strings.</p>}
      </div>
      {matches.length > shown && (
        <button type="button" onClick={() => setShown(shown + 100)}>
          Show more translations ({shown} of {matches.length})
        </button>
      )}
      {draft.size > 0 && (
        <details>
          <summary>Review changes ({draft.size})</summary>
          {Array.from(draft, ([index, value]) => {
            const entry = file.entries[index]!
            return (
              <p key={index}>
                <code>{label(entry.segments)}</code> <del>{entry.value}</del> <ins>{value}</ins>
              </p>
            )
          })}
        </details>
      )}
      {error && <p role="alert">{error}</p>}
      <p role="status">{status}</p>
      <div>
        <button type="button" disabled={busy || !draft.size} onClick={() => apply('save')}>
          Save translations
        </button>
        {file.canUndo && (
          <button type="button" disabled={busy || !!draft.size} onClick={() => apply('undo')}>
            Undo save
          </button>
        )}
        <button
          type="button"
          disabled={busy}
          onClick={() => {
            lock(false)
            close()
          }}
        >
          {draft.size ? 'Discard edits and close' : 'Back to files'}
        </button>
      </div>
    </section>
  )
}
