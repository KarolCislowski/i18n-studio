import { ToolDialog } from '../workspace-windows'
import { useEffect, useState } from 'react'
import { keyUsage } from '../../shared/catalog'
import { Results } from './Results'
import { Manage } from './Manage'
import './usage.css'
type Props = { saved: (key: string, mergedInto?: string) => void }

export function UsageDialog({
  close,
  saved,
  initialKey = '',
}: Props & { close: () => void; initialKey?: string }) {
  const [selected, select] = useState<string>()
  const [message, setMessage] = useState('')
  const [saving, setSaving] = useState(false)

  const [report, setReport] = useState<Awaited<ReturnType<typeof keyUsage>>>()
  const [error, setError] = useState('')
  const [attempt, retry] = useState(0)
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
    <ToolDialog
      className="repeat-dialog repeat-copy usage"
      title="Key usage"
      close={close}
      busy={saving}
    >
      {' '}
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
          {report && <Results initialKey={initialKey} report={report} manage={select} />}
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
    </ToolDialog>
  )
}
