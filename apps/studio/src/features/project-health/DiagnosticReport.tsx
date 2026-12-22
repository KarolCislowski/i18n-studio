import { useRef, useState } from 'react'
import { Copy } from 'lucide-react'
import { catalogOnly, project } from '../../shared/project'
import { diagnosticReport } from './diagnostics'
import type { Snapshot } from './useHealth'

declare const __STUDIO_VERSION__: string

export function DiagnosticReport({ snapshot }: { snapshot: Snapshot | undefined }) {
  const preview = useRef<HTMLTextAreaElement>(null)
  const [message, notify] = useState('')
  const report = diagnosticReport(
    { studio: __STUDIO_VERSION__, node: project.nodeVersion, catalogOnly },
    snapshot,
  )
  async function copy() {
    try {
      await navigator.clipboard.writeText(report)
      notify('Report copied.')
    } catch {
      preview.current?.focus()
      preview.current?.select()
      notify('Clipboard unavailable. Press Ctrl+C or ⌘C to copy the selected report.')
    }
  }
  return (
    <details className="diagnostic-report" onToggle={() => notify('')}>
      <summary>Diagnostic report</summary>
      <p>
        Review the versions, editor mode and latest scan summary before sharing. Nothing is sent
        automatically.
      </p>
      <textarea
        ref={preview}
        aria-label="Report preview"
        readOnly
        rows={report.split('\n').length}
        value={report}
      />
      <button type="button" onClick={copy}>
        <Copy />
        Copy report
      </button>
      <span role="status">{message}</span>
    </details>
  )
}
