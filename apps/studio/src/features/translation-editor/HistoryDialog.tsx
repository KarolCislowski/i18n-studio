import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { languageName } from '../../shared/languages'
import type { Version } from './history'
import './history.css'

type Props = {
  locale: string
  messageKey: string
  versions: Version[]
  current: string
  dirty: boolean
  onClose: () => void
  onRestore: (value: string) => void
}

const time = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeStyle: 'medium' })

export function HistoryDialog({
  locale,
  messageKey,
  versions,
  current,
  dirty,
  onRestore,
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    ref.current?.showModal()
  }, [])
  return createPortal(
    <dialog
      className="version-history"
      ref={ref}
      aria-labelledby="history-title"
      onCancel={onClose}
    >
      <h2 id="history-title">Version history</h2>
      <div className="history-key">
        {messageKey} · {languageName(locale)}
      </div>
      <div className="history-current">
        <strong>Current version</strong>
        <div lang={locale} dir="auto">
          {current}
        </div>
      </div>
      <p>
        {dirty
          ? 'Save or revert your draft before restoring a version.'
          : 'Previous versions from this tab. Restoring opens a draft for review.'}
      </p>
      <ol>
        {versions.map(({ value, replacedAt, action }, index) => (
          <li key={index}>
            <div className="history-caption">
              {action === 'undo' ? 'Before undo' : 'Before save'} · {time.format(replacedAt)}
            </div>
            <div lang={locale} dir="auto">
              {value}
            </div>
            <button
              type="button"
              disabled={dirty || value === current}
              onClick={() => onRestore(value)}
            >
              Restore as draft
            </button>
          </li>
        ))}
      </ol>
      <footer>
        <button type="button" onClick={onClose}>
          Close
        </button>
      </footer>
    </dialog>,
    document.body,
  )
}
