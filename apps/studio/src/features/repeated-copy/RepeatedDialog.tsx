import { ScanSummary } from './ScanSummary'
import { useEffect, useRef, useState } from 'react'
import { Copy, X } from 'lucide-react'
import { projectText } from '../../shared/catalog'
import type { CopyReport, CopyPreview } from '../../../server/setup/copyReview'
import { RepeatedCopy } from './RepeatedCopy'
type Item = CopyReport['items'][number]
export function RepeatedDialog({
  initial,
  visible,
  locate,
  onClose,
  onSaved,
}: {
  initial: string
  visible: Set<string>
  locate: (occurrence: string | null) => void
  onClose: () => void
  onSaved: () => void
}) {
  const [located, setLocated] = useState<Item>()
  function show(row?: Item) {
    locate(row?.occurrence ?? null)
    setLocated(row)
  }
  const ref = useRef<HTMLDialogElement>(null)
  const [report, setReport] = useState<CopyReport>()
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    let current = true
    projectText('scan')
      .then((data) => {
        if (current) setReport(data as CopyReport)
      })
      .catch((e) => {
        if (current) setError(e.message)
      })
    return () => {
      current = false
      dialog.close()
    }
  }, [])
  return (
    <dialog
      className={located ? 'repeat-dialog locating' : 'repeat-dialog'}
      ref={ref}
      aria-label="Repeated project text"
      onCancel={(event) => {
        event.preventDefault()
        if (located) show()
        else onClose()
      }}
    >
      {located && (
        <button type="button" onClick={() => show()}>
          Back to selection
        </button>
      )}
      <div className="repeat-title">
        <Copy />
        <h2>Repeated project text</h2>
        <button type="button" aria-label="Close repeated text" onClick={onClose}>
          <X />
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : message ? (
        <p role="status">{message}</p>
      ) : report ? (
        <>
          <ScanSummary report={report} />
          <RepeatedCopy
            initial={initial}
            visible={visible}
            show={show}
            report={report}
            review={(input) => projectText('review', input) as Promise<CopyPreview>}
            apply={async (token) => {
              await projectText('apply', { token })
            }}
            saved={(value) => {
              setMessage(value)
              onSaved()
            }}
          />
        </>
      ) : (
        <p>Scanning project files…</p>
      )}
    </dialog>
  )
}
