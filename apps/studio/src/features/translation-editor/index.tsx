import { useEffect, useEffectEvent, useState } from 'react'
import { requestEntry, type Entry } from '../../shared/catalog'
import './editor.css'

type Props = { locale: string; messageKey: string; onCatalogValue: (value: string) => void }

export default function TranslationEditor({ locale, messageKey, onCatalogValue }: Props) {
  const [entry, setEntry] = useState<Entry>()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [reload, setReload] = useState(0)
  const reportLoaded = useEffectEvent(onCatalogValue)

  useEffect(() => {
    let current = true
    requestEntry(locale, messageKey)
      .then((result) => {
        if (!current) return
        setEntry(result)
        setDraft(result.value)
        reportLoaded(result.value)
      })
      .catch((reason: unknown) => {
        if (current)
          setError(
            reason instanceof Error ? reason.message : 'Could not load the translation. Try again.',
          )
      })
    return () => {
      current = false
    }
  }, [locale, messageKey, reload])

  async function save() {
    if (!entry || saving) return
    setSaving(true)
    setError('')
    try {
      const updated = await requestEntry(locale, messageKey, { ...entry, value: draft })
      setEntry(updated)
      setSaved(true)
      onCatalogValue(updated.value)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Could not save this translation.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="editor"
      onSubmit={(event) => {
        event.preventDefault()
        void save()
      }}
    >
      {entry ? (
        <>
          <label>
            Translation
            <textarea
              lang={locale}
              rows={3}
              value={draft}
              disabled={saving}
              onChange={(event) => {
                setDraft(event.target.value)
                setSaved(false)
                setError('')
              }}
            />
          </label>
          <button disabled={saving || draft === entry.value}>
            {saving ? 'Saving…' : 'Save changes'}
          </button>
        </>
      ) : (
        !error && <p>Loading translation…</p>
      )}
      {saved && <span role="status">Saved</span>}
      {error && (
        <>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('')
              setEntry(undefined)
              setReload((count) => count + 1)
            }}
          >
            {entry ? 'Discard draft and reload' : 'Retry'}
          </button>
        </>
      )}
    </form>
  )
}
