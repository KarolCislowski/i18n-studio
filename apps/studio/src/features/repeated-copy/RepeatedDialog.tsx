import type { WithPreviewMessage } from '../../shared/catalog'
import { SourceMatches } from './SourceMatches'
import type { Candidate } from '../../shared/candidate'
import { useModalDialog } from '../../shared/useModalDialog'
import { useProjectScan, ScanStatus } from './useProjectScan'
import { ScanSummary } from './ScanSummary'
import { useEffect, useState } from 'react'
import { Copy, X } from 'lucide-react'
import { projectText } from '../../shared/catalog'
import type { CopyReport, CopyPreview } from '../../../server/setup/copyReview'
import { RepeatedCopy } from './RepeatedCopy'
type Item = CopyReport['items'][number]
export function RepeatedDialog({
  withPreviewMessage,
  initial,
  visible,
  locate,
  onClose,
  onSaved,
  onChoose,
}: {
  withPreviewMessage: WithPreviewMessage
  initial: string
  visible: Set<string>
  locate: (occurrence: string | null) => void
  onClose: () => void
  onSaved: () => void
  onChoose: (candidate: Candidate) => void
}) {
  const [located, setLocated] = useState<Item>()
  function show(row?: Item) {
    locate(row?.occurrence ?? null)
    setLocated(row)
  }
  const ref = useModalDialog()
  const scan = useProjectScan()
  const { report, start } = scan
  const [message, setMessage] = useState('')
  useEffect(() => {
    void start()
  }, [start])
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
      {message ? (
        <p role="status">{message}</p>
      ) : report ? (
        <>
          <ScanSummary report={report} />
          {initial && <SourceMatches text={initial} items={report.items} onChoose={onChoose} />}
          <RepeatedCopy
            initial={initial}
            visible={visible}
            show={show}
            report={report}
            review={(input) => projectText('review', input) as Promise<CopyPreview>}
            apply={async ({ token, key, values, reuse }) => {
              const save = () => projectText('apply', { token })
              await (reuse ? save() : withPreviewMessage(key, values, save))
            }}
            saved={(value) => {
              setMessage(value)
              onSaved()
            }}
          />
        </>
      ) : (
        <>
          <ScanStatus scan={scan} />
          {(scan.canceled || scan.error) && (
            <button type="button" onClick={() => start()}>
              Scan again
            </button>
          )}
        </>
      )}
    </dialog>
  )
}
