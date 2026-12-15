import type { SampleProps } from '../../shared/SamplePreview'
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { requestEntry, type Entry } from '../../shared/catalog'
import { VariableField, VariableSamples } from '../../shared/variables'
import { readPlural, readInterpolation, type Samples } from '@i18n-studio/core'
import PluralEditor from '../../shared/plural-editor'
import './editor.css'

type Props = SampleProps & {
  locale: string
  reference: string | undefined
  messageKey: string
  onCatalogValue: (value: string) => void
}

export default function TranslationEditor({
  showSample,
  reference,
  locale,
  messageKey,
  onCatalogValue,
}: Props) {
  const [entry, setEntry] = useState<Entry>()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [reload, setReload] = useState(0)
  const [sourceMode, setSourceMode] = useState(false)
  const [samples, setSamples] = useState<Samples>({})
  const variables = useMemo(() => {
    const source = readInterpolation(entry?.value ?? '')
    const expected = reference && readInterpolation(reference)?.variables
    return source && expected && expected.length ? expected : source?.variables
  }, [entry, reference])
  const plural = useMemo(() => readPlural(draft, locale), [draft, locale])
  function change(value: string) {
    setDraft(value)
    setSaved(false)
    setError('')
  }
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
    if (!entry || saving || draft === entry.value) return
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
          <fieldset disabled={saving}>
            {plural && (
              <div className="modes">
                <button
                  type="button"
                  aria-pressed={!sourceMode}
                  onClick={() => setSourceMode(false)}
                >
                  Plural forms
                </button>
                <button type="button" aria-pressed={sourceMode} onClick={() => setSourceMode(true)}>
                  ICU source
                </button>
              </div>
            )}
            {variables?.length && !plural ? (
              <>
                <VariableSamples variables={variables} samples={samples} onChange={setSamples} />
                <VariableField
                  inspector
                  showSample={saving ? undefined : showSample}
                  variables={variables}
                  samples={samples}
                  locale={locale}
                  value={draft}
                  onChange={change}
                />
              </>
            ) : plural && !sourceMode ? (
              <PluralEditor
                showSample={saving ? undefined : showSample}
                message={plural}
                locale={locale}
                onChange={change}
              />
            ) : (
              <label>
                Translation
                <textarea
                  lang={locale}
                  rows={plural ? 7 : 3}
                  value={draft}
                  onChange={(event) => {
                    setSourceMode(true)
                    change(event.target.value)
                  }}
                />
              </label>
            )}
          </fieldset>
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
