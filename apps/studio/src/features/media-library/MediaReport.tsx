import { createPortal } from 'react-dom'
import { useModalDialog } from '../../shared/useModalDialog'
import { Compare } from './Compare'
import { Health } from './Health'
import type { Snapshot } from './coverage'
import './reports.css'

export function MediaReport({
  snapshot,
  locales,
  name,
  close,
}: {
  snapshot: Snapshot
  locales: string[]
  name: string
  close: () => void
}) {
  const ref = useModalDialog()
  const title = name ? 'Compare media' : 'Media Health'
  return createPortal(
    <dialog
      className="workspace-picker media-report"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        close()
      }}
    >
      <div className="library-summary">
        <h2>{title}</h2>
        <button onClick={close}>Close</button>
      </div>
      {name ? (
        <Compare snapshot={snapshot} locales={locales} name={name} />
      ) : (
        <Health snapshot={snapshot} locales={locales} />
      )}
    </dialog>,
    document.body,
  )
}
