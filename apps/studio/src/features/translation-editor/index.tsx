import { HelpLink } from '../../shared/HelpLink'
import { DraftFiles } from '../file-review'
import { ConflictDialog } from './ConflictDialog'
import type { MessageHistory } from './useSaveHistory'
import type { Version } from './history'
import { HistoryDialog } from './HistoryDialog'
import { History, Undo2 } from 'lucide-react'
export { useSaveHistory } from './useSaveHistory'
import RichTextEditor from './rich-text'
import { project } from '../../shared/project'
import { ContextPanel } from './ContextPanel'
import type { SampleProps } from '../../shared/SamplePreview'
import { useEffect, useEffectEvent, useMemo, useState } from 'react'
import { CatalogConflict, requestEntry, type Entry } from '../../shared/catalog'
import { VariableField, VariableSamples } from '../../shared/variables'
import {
  readRichText,
  richTextIssue,
  readVariant,
  readInterpolation,
  type Samples,
} from '@i18n-studio/core'
import VariantEditor, { FormExamples, variantLabels } from '../../shared/variant-editor'
import './editor.css'

type Props = SampleProps & {
  saves: MessageHistory
  active: boolean
  locale: string
  reference: string | undefined
  messageKey: string
  onDirtyChange: (changed: boolean) => void
  onSaved: () => void
  onCatalogValue: (value: string) => void
}

export default function TranslationEditor({
  active,
  saves,
  showSample,
  reference,
  locale,
  messageKey,
  onDirtyChange,
  onSaved,
  onCatalogValue,
}: Props) {
  const [entry, setEntry] = useState<Entry>()
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<Error>()
  const [editorVersion, setEditorVersion] = useState(0)
  const [comparing, setComparing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState<Version['action']>()
  const [showHistory, setShowHistory] = useState(false)
  const { history, persist } = saves
  const dirty = entry !== undefined && draft !== entry.value
  const previous = history && history.current === entry?.value ? history.undo[0] : undefined
  const [reload, setReload] = useState(0)
  const [sourceMode, setSourceMode] = useState(false)
  const [samples, setSamples] = useState<Samples>({})
  const variables = useMemo(() => {
    const source = readInterpolation(entry?.value ?? '')
    const expected = reference && readInterpolation(reference)?.variables
    return source && expected && expected.length ? expected : source?.variables
  }, [entry, reference])
  const tags = project.richTextTags?.[messageKey]
  const rich = useMemo(
    () => (Array.isArray(tags) ? readRichText(draft, tags) : null),
    [draft, tags],
  )
  const richError = entry && Array.isArray(tags) ? richTextIssue(draft, entry.value, tags) : null
  const variant = useMemo(() => readVariant(draft, locale), [draft, locale])
  function change(value: string) {
    const changed = value !== entry?.value
    if (dirty !== changed) onDirtyChange(changed)
    setDraft(value)
    setSaved(undefined)
    setError(undefined)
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
            reason instanceof Error
              ? reason
              : new Error('Could not load the translation. Try again.'),
          )
      })
    return () => {
      current = false
    }
  }, [locale, messageKey, reload])

  function restore(value: string) {
    setShowHistory(false)
    setEditorVersion((n) => n + 1)
    change(value)
  }

  async function save(action: Version['action'] = 'save') {
    if (!entry || saving) return
    const value = action === 'undo' ? previous?.value : draft
    if (value === undefined || value === entry.value) return
    if (action === 'undo') {
      if (dirty) return
      restore(value)
    } else if (richError) return
    setSaving(true)
    setError(undefined)
    try {
      const updated = await persist(entry, value, action)
      setEntry(updated)
      onDirtyChange(false)
      setSaved(action)
      onCatalogValue(updated.value)
      onSaved()
    } catch (reason) {
      setError(reason instanceof Error ? reason : new Error('Could not save this translation.'))
    } finally {
      setSaving(false)
    }
  }

  return (
    <>
      {active && entry && (
        <ContextPanel
          key={entry.revision}
          messageKey={messageKey}
          locale={locale}
          entry={entry}
          draft={draft}
        />
      )}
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
              {(variant || rich) && (
                <div className="modes">
                  <button
                    type="button"
                    aria-pressed={!sourceMode}
                    onClick={() => setSourceMode(false)}
                  >
                    {variant ? variantLabels[variant.kind] : 'Rich text'}
                  </button>
                  <button
                    type="button"
                    aria-pressed={sourceMode}
                    onClick={() => setSourceMode(true)}
                  >
                    ICU source
                  </button>
                </div>
              )}
              {rich && !sourceMode ? (
                <RichTextEditor
                  key={editorVersion}
                  initial={rich}
                  locale={locale}
                  samples={samples}
                  onSamples={setSamples}
                  onChange={change}
                />
              ) : variables?.length && !variant && !Array.isArray(tags) ? (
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
              ) : variant && !sourceMode ? (
                <VariantEditor
                  source={draft}
                  showSample={saving ? undefined : showSample}
                  message={variant}
                  locale={locale}
                  onChange={change}
                />
              ) : (
                <>
                  <label>
                    Translation
                    <textarea
                      lang={locale}
                      rows={variant ? 7 : 3}
                      value={draft}
                      onChange={(event) => {
                        setSourceMode(true)
                        change(event.target.value)
                      }}
                    />
                  </label>
                  <FormExamples onChange={change} source={draft} locale={locale} />{' '}
                </>
              )}
            </fieldset>
            {richError && <p role="alert">{richError}</p>}
            {dirty && !richError && (
              <DraftFiles
                key={JSON.stringify([messageKey, locale, entry.revision, draft])}
                locale={locale}
                messageKey={messageKey}
                entry={entry}
                value={draft}
              />
            )}
            <button disabled={saving || !!richError || !dirty}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        ) : (
          !error && <p>Loading translation…</p>
        )}
        {saved && <span role="status">{saved === 'undo' ? 'Save undone' : 'Saved'}</span>}
        {error && (
          <>
            <p role="alert">{error.message}</p>
            {error instanceof CatalogConflict ? (
              <HelpLink topic="conflicts" />
            ) : (
              !entry && <HelpLink topic="connection" />
            )}
            {entry && error instanceof CatalogConflict && (
              <button type="button" aria-haspopup="dialog" onClick={() => setComparing(true)}>
                Compare versions
              </button>
            )}
            <button
              className={entry ? 'discard' : undefined}
              type="button"
              onClick={() => {
                setError(undefined)
                onDirtyChange(false)
                setEntry(undefined)
                setReload((count) => count + 1)
              }}
            >
              {entry ? 'Discard draft and reload' : 'Retry'}
            </button>
          </>
        )}
      </form>
      {active && entry && history && (
        <>
          <div className="history-actions">
            <button
              type="button"
              disabled={saving || dirty || !previous}
              onClick={() => void save('undo')}
            >
              <Undo2 />
              Undo save
            </button>
            <button
              type="button"
              aria-haspopup="dialog"
              disabled={saving}
              onClick={() => setShowHistory(true)}
            >
              <History />
              Version history
            </button>
          </div>
          {showHistory && (
            <HistoryDialog
              messageKey={messageKey}
              locale={locale}
              current={entry.value}
              versions={history.versions}
              dirty={dirty}
              onClose={() => setShowHistory(false)}
              onRestore={restore}
            />
          )}
        </>
      )}
      {active && entry && comparing && (
        <ConflictDialog
          locale={locale}
          messageKey={messageKey}
          original={entry.value}
          draft={draft}
          onClose={() => setComparing(false)}
          onApply={(current, value) => {
            setComparing(false)
            setError(undefined)
            setEditorVersion((count) => count + 1)
            setEntry(current)
            setDraft(value)
            onDirtyChange(value !== current.value)
            onCatalogValue(current.value)
          }}
        />
      )}
    </>
  )
}
