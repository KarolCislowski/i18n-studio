import { ToolDialog } from '../workspace-windows'
import { DiagnosticReport } from './DiagnosticReport'
import { useState } from 'react'
import { RefreshCw } from 'lucide-react'
import type { CatalogRow } from '../../shared/catalog'
import type { Candidate } from '../../shared/candidate'
import { useHealth } from './useHealth'
import { Dashboard } from './Dashboard'
import './health.css'

export type Actions = {
  preview: { occurrences: Set<string>; keys: string[] } | undefined
  locale: string
  edit: (row: CatalogRow, locale: string) => void
  add: (candidate: Candidate) => void
  repeat: (text: string) => void
  exclude: (id: string, excluded: boolean) => Promise<void>
}
export default function ProjectHealth({ close, ...actions }: Actions & { close: () => void }) {
  const { snapshot, progress, error, refresh } = useHealth()
  const [busy, wait] = useState(false)
  return (
    <ToolDialog className="health repeat-copy" title="Project health" close={close} busy={busy}>
      <div className="repeat-title">
        {' '}
        {(snapshot || error) && (
          <button type="button" disabled={busy} onClick={refresh}>
            <RefreshCw size={15} />
            Scan again
          </button>
        )}
      </div>
      {(snapshot || error) && <DiagnosticReport snapshot={snapshot} />}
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
    </ToolDialog>
  )
}
