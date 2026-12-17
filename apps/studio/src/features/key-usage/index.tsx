import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, X } from 'lucide-react'
import { keyUsage } from '../../shared/catalog'
import { Results } from './Results'
import './usage.css'

export default function KeyUsage() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="view" type="button" onClick={() => setOpen(true)}>
        Key usage
      </button>
      {open && createPortal(<UsageDialog close={() => setOpen(false)} />, document.body)}
    </>
  )
}

function UsageDialog({ close }: { close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [report, setReport] = useState<Awaited<ReturnType<typeof keyUsage>>>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
  useEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])
  useEffect(() => {
    const controller = new AbortController()
    keyUsage(controller.signal)
      .then((result) => {
        if (!controller.signal.aborted) setReport(result)
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message)
      })
    return () => controller.abort()
  }, [attempt])
  const busy = !report && !error
  return (
    <dialog
      className="repeat-dialog repeat-copy usage"
      aria-label="Key usage"
      ref={dialog}
      onCancel={close}
    >
      <div className="repeat-title">
        <Search />
        <h2>Key usage</h2>
        <button type="button" aria-label="Close key usage" onClick={close}>
          <X />
        </button>
      </div>
      {busy ? (
        <>
          <p role="status">Scanning project files…</p>
          <button onClick={close}>Cancel scan</button>
        </>
      ) : (
        <>
          {error && <p role="alert">{error}</p>}
          {report && <Results report={report} />}
          <button
            type="button"
            onClick={() => {
              setReport(undefined)
              setError('')
              retry(attempt + 1)
            }}
          >
            Scan again
          </button>
        </>
      )}
    </dialog>
  )
}
