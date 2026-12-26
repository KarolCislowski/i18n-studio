import { useState } from 'react'
import { createPortal } from 'react-dom'
import { locales } from '../../shared/languages'
import { useModalDialog } from '../../shared/useModalDialog'
import { MediaForm } from '../media-form'
import type { Snapshot } from '../media-library'
import type { SourceEdit } from './matches'

export function SourceEditor({
  snapshot,
  edit,
  close,
  saved,
}: {
  snapshot: Snapshot
  edit: SourceEdit
  close: () => void
  saved: () => void
}) {
  const ref = useModalDialog()
  const [busy, wait] = useState(false)
  return createPortal(
    <dialog
      ref={ref}
      className="workspace-picker inspected-editor"
      aria-label="Edit media source"
      onCancel={(event) => {
        event.preventDefault()
        if (!busy) close()
      }}
    >
      <header>
        <h2>Edit media source</h2>
        <button disabled={busy} onClick={close}>
          Close
        </button>
      </header>
      <MediaForm
        locales={locales}
        busy={busy}
        wait={wait}
        library={{ ...snapshot, ...edit, saved }}
      />
    </dialog>,
    document.body,
  )
}
