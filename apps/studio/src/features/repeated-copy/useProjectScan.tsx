import { useCallback, useEffect, useRef, useState } from 'react'
import type { CopyReport } from '../../../server/setup/copyReview'
import type { ScanProgress } from '../../../server/setup/scanSession'

import { loadScan, type Session } from './loadScan'

export function useProjectScan() {
  const pending = useRef<AbortController | null>(null)
  const [progress, setProgress] = useState<ScanProgress>()
  const [report, setReport] = useState<CopyReport>()
  const [error, setError] = useState('')
  const [canceled, setCanceled] = useState(false)
  const cancel = useCallback(() => pending.current?.abort(), [])
  useEffect(
    () => () => {
      cancel()
      pending.current = null
    },
    [cancel],
  )
  const start = useCallback(
    async (session?: Session) => {
      cancel()
      const controller = new AbortController()
      pending.current = controller
      setCanceled(false)
      setError('')
      setReport(undefined)
      setProgress({ scanned: 0, matches: 0 })
      try {
        const next = await loadScan(session, controller.signal, (value) => {
          if (pending.current === controller) setProgress(value)
        })
        controller.signal.throwIfAborted()
        if (pending.current === controller) setReport(next)
      } catch (e) {
        if (pending.current === controller) {
          if (controller.signal.aborted) setCanceled(true)
          else setError(e instanceof Error ? e.message : 'Could not scan this project.')
        }
      } finally {
        if (pending.current === controller) {
          pending.current = null
          setProgress(undefined)
        }
      }
    },
    [cancel],
  )
  return { report, error, progress, start, cancel, canceled }
}

export function ScanStatus({ scan }: { scan: ReturnType<typeof useProjectScan> }) {
  if (scan.error) return <p role="alert">{scan.error}</p>
  if (scan.canceled) return <p role="status">Scan canceled.</p>
  if (!scan.progress) return null
  return (
    <div className="repeat-copy">
      <progress aria-label="Scanning project files" />
      <p role="status">
        Scanning project files… {scan.progress.scanned} scanned, {scan.progress.matches} candidates.
      </p>
      <button type="button" onClick={scan.cancel}>
        Cancel scan
      </button>
    </div>
  )
}
