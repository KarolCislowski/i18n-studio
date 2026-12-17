import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Search, X } from 'lucide-react'
import { keyUsage } from '../../shared/catalog'
import { Results } from './Results'
import { Manage } from './Manage'
import './usage.css'
type Props = { saved: (key: string, mergedInto?: string) => void }

export default function KeyUsage({ saved }: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="view" type="button" onClick={() => setOpen(true)}>
        Key usage
      </button>
      {open &&
        createPortal(<UsageDialog saved={saved} close={() => setOpen(false)} />, document.body)}
    </>
  )
}

function UsageDialog({ close, saved }: Props & { close: () => void }) {
  const [selected, select] = useState<string>()
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)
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
      onCancel={(event) => {
        event.preventDefault()
        if (!saving) close()
      }}
    >
      <div className="repeat-title">
        <Search />
        <h2>Key usage</h2>
        <button type="button" aria-label="Close key usage" disabled={saving} onClick={close}>
          <X />
        </button>
      </div>
      {selected && report ? (
        <Manage
          name={selected}
          report={report}
          back={() => select(undefined)}
          saving={saving}
          setSaving={setSaving}
          done={(text, mergedInto) => {
            setMessage(text)
            select(undefined)
            setReport(undefined)
            retry(attempt + 1)
            saved(selected, mergedInto)
          }}
        />
      ) : busy ? (
        <>
          <p role="status">Scanning project files…</p>
          <button onClick={close}>Cancel scan</button>
        </>
      ) : (
        <>
          {error && <p role="alert">{error}</p>}
          {message && <p role="status">{message}</p>}
          {report && <Results report={report} manage={select} />}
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
