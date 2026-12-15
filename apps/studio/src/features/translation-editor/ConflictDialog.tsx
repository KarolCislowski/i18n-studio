import { MergedPreview } from './MergedPreview'
import { mergeForms, type FormChoice } from '@i18n-studio/core'
import { FormChoices } from './FormChoices'
import { useMessageDiff } from './MessageDiff'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { requestEntry, type Entry } from '../../shared/catalog'
import { languageName } from '../../shared/languages'
import './conflict.css'

type Props = {
  locale: string
  messageKey: string
  original: string
  draft: string
  onClose: () => void
  onApply: (current: Entry, value: string) => void
}

export function ConflictDialog({ locale, messageKey, original, draft, onClose, onApply }: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  const [current, setCurrent] = useState<Entry>()
  const [error, setError] = useState('')
  const [retry, setRetry] = useState(0)
  const diff = useMessageDiff(current?.value ?? draft, draft, locale)
  const [manual, setManual] = useState<string>()
  const [choices, setChoices] = useState(() => new Map<string, FormChoice>())
  const merge = useMemo(
    () =>
      current && current.value !== original && current.value !== draft
        ? mergeForms(original, current.value, draft, choices)
        : null,
    [current, original, draft, choices],
  )
  const result = manual ?? merge?.value ?? draft
  const pending = manual === undefined && merge?.conflicts.some(({ id }) => !choices.has(id))

  useEffect(() => {
    ref.current?.showModal()
  }, [])
  useEffect(() => {
    let cancelled = false
    requestEntry(locale, messageKey)
      .then((entry) => {
        if (!cancelled) setCurrent(entry)
      })
      .catch((reason: unknown) => {
        if (!cancelled)
          setError(reason instanceof Error ? reason.message : 'Could not read the file version.')
      })
    return () => {
      cancelled = true
    }
  }, [locale, messageKey, retry])
  return createPortal(
    <dialog ref={ref} className="conflict" aria-labelledby="compare-title" onCancel={onClose}>
      <h2 id="compare-title">Compare versions</h2>
      <div className="conflict-key">
        {messageKey} · {languageName(locale)}
      </div>
      {current ? (
        <>
          {current.value === original && (
            <p className="conflict-note">The file changed, but this translation is unchanged.</p>
          )}
          {diff.legend}
          <div className="versions">
            <div>
              <h3>File version</h3>
              <div role="group" aria-label="File version" lang={locale} dir="auto">
                {diff.before}
              </div>
              <button type="button" onClick={() => setManual(current.value)}>
                Use file version
              </button>
            </div>
            <div>
              <h3>Your draft</h3>
              <div role="group" aria-label="Your draft" lang={locale} dir="auto">
                {diff.after}
              </div>
              <button type="button" onClick={() => setManual(draft)}>
                Use draft
              </button>
            </div>
          </div>
          {merge &&
            (manual === undefined ? (
              <FormChoices
                locale={locale}
                conflicts={merge.conflicts}
                choices={choices}
                onChoose={(id, side) => setChoices((previous) => new Map(previous).set(id, side))}
              />
            ) : (
              <button className="resume-merge" type="button" onClick={() => setManual(undefined)}>
                Resume form merge
              </button>
            ))}
          <MergedPreview onChange={setManual} source={result} locale={locale} pending={!!pending} />
          <label>
            Merged translation
            <textarea
              lang={locale}
              dir="auto"
              rows={4}
              readOnly={pending}
              value={result}
              onChange={(event) => setManual(event.target.value)}
            />
          </label>
          <p className="conflict-note">
            {pending
              ? 'Choose the remaining forms before applying the result.'
              : result === current.value
                ? 'Applying the file version clears this draft.'
                : 'Review the result in the editor before saving.'}
          </p>
        </>
      ) : error ? (
        <>
          <p role="alert">{error}</p>
          <button
            type="button"
            onClick={() => {
              setError('')
              setRetry((n) => n + 1)
            }}
          >
            Retry
          </button>
        </>
      ) : (
        <div role="status">Loading file version…</div>
      )}
      <footer>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        {current && (
          <button
            type="button"
            className="apply"
            disabled={pending}
            onClick={() => onApply(current, result)}
          >
            Apply to editor
          </button>
        )}
      </footer>
    </dialog>,
    document.body,
  )
}
