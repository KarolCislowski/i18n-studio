import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Activity, RefreshCw, X } from 'lucide-react'
import type { CatalogRow } from '../../shared/catalog'
import type { Candidate } from '../../shared/candidate'
import { useHealth } from './useHealth'
import { Dashboard } from './Dashboard'
import './health.css'

export type Actions = {
  locale: string
  edit: (row: CatalogRow, locale: string) => void
  add: (candidate: Candidate) => void
  repeat: (text: string) => void
  exclude: (id: string, excluded: boolean) => Promise<void>
}
export default function ProjectHealth(props: Actions) {
  const [open, set] = useState(false)
  return (
    <>
      <button type="button" className="view" onClick={() => set(true)}>
        <Activity />
        Project health
      </button>
      {open &&
        createPortal(<HealthDialog actions={props} close={() => set(false)} />, document.body)}
    </>
  )
}

function HealthDialog({ actions, close }: { actions: Actions; close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  const { snapshot, progress, error, refresh } = useHealth()
  const [busy, wait] = useState(false)
  useEffect(() => {
    const dialog = ref.current!
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label="Project health"
      className="health repeat-copy"
      onCancel={(e) => {
        e.preventDefault()
        if (!busy) close()
      }}
    >
      <div className="repeat-title">
        <Activity />
        <h2>Project health</h2>
        {(snapshot || error) && (
          <button type="button" disabled={busy} onClick={refresh}>
            <RefreshCw size={15} />
            Scan again
          </button>
        )}
        <button type="button" aria-label="Close project health" disabled={busy} onClick={close}>
          <X size={18} />
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : snapshot ? (
        <Dashboard data={snapshot} actions={actions} close={close} busy={busy} wait={wait} />
      ) : (
        <>
          <p role="status">Reading project… {progress && progress.scanned + ' files scanned'}</p>
          <button type="button" onClick={close}>
            Cancel scan
          </button>
        </>
      )}
    </dialog>
  )
}
