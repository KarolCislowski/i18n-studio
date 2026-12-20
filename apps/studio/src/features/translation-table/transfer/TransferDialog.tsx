import { HelpLink } from '../../../shared/HelpLink'
import { ResultPages } from '../../../shared/ResultPages'
import { useState } from 'react'
import { X } from 'lucide-react'
import { applyImport, previewImport, type CatalogRow } from '../../../shared/catalog'
import { useModalDialog } from '../../../shared/useModalDialog'
import { download, readTranslations } from './files'
import './transfer.css'

type Props = {
  rows: CatalogRow[]
  locale: string
  namespace: string
  close: () => void
  saved: (count: number) => void
}
export default function TransferDialog({ rows, locale, namespace, close, saved }: Props) {
  const ref = useModalDialog('select')
  const [format, setFormat] = useState('json')
  const [file, choose] = useState<File>()
  const [missingOnly, limit] = useState(true)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [preview, show] = useState<Awaited<ReturnType<typeof previewImport>>>()
  const [selected, select] = useState(new Set<string>())
  const entries = rows
    .filter((row) => !namespace || row.key.startsWith(namespace + '.'))
    .map((row) => [row.key, row.values[locale] ?? ''])
  async function run(task: () => void | Promise<void>) {
    setError('')
    setBusy(true)
    try {
      await task()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not process the file.')
    } finally {
      setBusy(false)
    }
  }
  async function review() {
    if (!file) return
    const entries = await readTranslations(file)
    const plan = await previewImport({ locale, namespace, missingOnly, entries })
    select(new Set(plan.changes.filter((item) => !item.before?.trim()).map((item) => item.key)))
    show(plan)
  }
  function back() {
    show(undefined)
    setError('')
  }
  return (
    <dialog
      ref={ref}
      aria-label="Import & export"
      className="transfer repeat-dialog"
      onCancel={(e) => {
        e.preventDefault()
        e.stopPropagation()
        if (!busy) {
          if (preview) back()
          else close()
        }
      }}
    >
      <div className="repeat-title">
        <h2>Import &amp; export</h2>
        <button aria-label="Close transfer" disabled={busy} onClick={close}>
          <X />
        </button>
      </div>
      <p>
        <strong>{locale}</strong> · {namespace || 'All namespaces'} · {entries.length} keys
      </p>
      {error && <p role="alert">{error}</p>}
      {error ? <HelpLink topic="importError" /> : preview && <HelpLink topic="importReview" />}
      <fieldset disabled={busy} hidden={!!preview}>
        <legend>Export</legend>
        <p>Download raw translations for this scope. Search and status filters are ignored.</p>
        <label>
          Export format
          <select value={format} onChange={(e) => setFormat(e.target.value)}>
            <option value="json">JSON</option>
            <option value="csv">CSV</option>
            <option value="xlsx">XLSX</option>
          </select>
        </label>
        <button onClick={() => run(() => download(entries, locale, format))}>Download</button>
      </fieldset>
      <fieldset disabled={busy} hidden={!!preview}>
        <legend>Import</legend>
        <p>
          Use a JSON catalog or two text columns named key and translation. Include the full key
          path. Blank translations are skipped.
        </p>
        <label>
          Translation file
          <input
            type="file"
            accept=".json,.csv,.xlsx"
            onChange={(event) => {
              choose(event.target.files?.[0])
              setError('')
            }}
          />
        </label>
        <label className="transfer-check">
          <input type="checkbox" checked={missingOnly} onChange={(e) => limit(e.target.checked)} />
          Missing only
        </label>
        <button className="primary" disabled={!file} onClick={() => run(review)}>
          Review import
        </button>
      </fieldset>
      {preview && (
        <>
          <p>
            {preview.changes.length ? preview.changes.length + ' proposed' : 'No changes'} ·{' '}
            {preview.skipped} skipped
          </p>
          {preview.changes.length > 0 && (
            <>
              <p>Existing translations are unchecked. Select each replacement to include it.</p>
              <code>{preview.paths.join(', ')}</code>
              <div className="transfer-rows">
                <ResultPages rows={preview.changes} label="translations">
                  {({ key, before, after }) => (
                    <label key={key}>
                      <span className="transfer-check">
                        <input
                          type="checkbox"
                          aria-label={'Import ' + key}
                          disabled={busy}
                          checked={selected.has(key)}
                          onChange={(e) => {
                            const next = new Set(selected)
                            if (e.target.checked) next.add(key)
                            else next.delete(key)
                            select(next)
                          }}
                        />
                        <code>{key}</code>
                      </span>
                      {before?.trim() && <del>{before}</del>}
                      <ins>{after}</ins>
                    </label>
                  )}
                </ResultPages>
              </div>
            </>
          )}
          <footer>
            <button disabled={busy} onClick={back}>
              Back
            </button>
            <button
              className="primary"
              disabled={busy || !selected.size}
              onClick={() =>
                run(async () => {
                  await applyImport(preview.token, [...selected])
                  saved(selected.size)
                })
              }
            >
              Apply {selected.size} {selected.size === 1 ? 'change' : 'changes'}
            </button>
          </footer>
        </>
      )}
      {busy && <p role="status">Processing…</p>}
    </dialog>
  )
}
