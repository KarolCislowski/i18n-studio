import { useState } from 'react'
import { reviewKey, applyKey } from '../../shared/catalog'
import type { UsageReport } from '../../../server/keyUsage/report'
import { ResultPages } from '../../shared/ResultPages'
type Props = {
  name: string
  report: UsageReport
  back: () => void
  saving: boolean
  setSaving: (value: boolean) => void
  done: (message: string) => void
}
export function Manage({ name, report, back, saving, setSaving, done }: Props) {
  const [target, setTarget] = useState(name)
  const [preview, setPreview] = useState<Awaited<ReturnType<typeof reviewKey>>>()
  const [error, setError] = useState('')
  const row = report.keys.find((row) => row.key === name)!
  const reason =
    report.skipped || report.ignoredDirectories
      ? 'Resolve skipped files and ignored directories before changing keys.'
      : report.dynamic.some((ref) => name.startsWith(ref.prefix))
        ? 'Resolve dynamic references before changing this key.'
        : ''
  async function submit(destination: string | null) {
    setSaving(true)
    setError('')
    try {
      if (!preview) setPreview(await reviewKey(name, destination))
      else {
        await applyKey(preview.token)
        done(
          preview.target
            ? 'Moved ' + name + ' to ' + preview.target + '.'
            : 'Deleted ' + name + '.',
        )
      }
    } catch (e) {
      setPreview(undefined)
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  return (
    <fieldset disabled={saving}>
      <h3>{name}</h3>
      {preview ? (
        <>
          <p>
            {preview.target
              ? 'Move to ' + preview.target
              : 'Permanently delete this key and its metadata'}{' '}
            · {preview.uses.length} direct references
          </p>
          {Object.entries(preview.values).map(([code, text]) => (
            <p key={code}>
              <strong>{code}</strong> · {text}
            </p>
          ))}
          <h4>Files to update ({preview.files.length})</h4>
          <div className="repeat-list">
            <ResultPages rows={preview.files} label="files">
              {(file) => <code key={file}>{file}</code>}
            </ResultPages>
          </div>
          {preview.replacements.length > 0 && (
            <>
              <h4>Source changes ({preview.replacements.length})</h4>
              <div className="repeat-list">
                <ResultPages rows={preview.replacements} label="changes">
                  {(edit) => (
                    <article
                      key={edit.path + ':' + edit.line + ':' + preview.replacements.indexOf(edit)}
                    >
                      {edit.path}:{edit.line}
                      <code>
                        <del>{edit.before}</del> →{' '}
                        {edit.after ? <ins>{edit.after}</ins> : 'Remove namespace'}
                      </code>
                    </article>
                  )}
                </ResultPages>
              </div>
            </>
          )}
          <p>
            Check custom wrappers, hand-written references and external consumers. This change
            cannot be undone in Studio.
          </p>
          <div className="repeat-actions">
            <button onClick={() => setPreview(undefined)}>Back to editing</button>
            <button
              className={preview.target ? 'primary' : 'danger'}
              onClick={() => submit(preview.target)}
            >
              {preview.target ? 'Apply move' : 'Delete key'}
            </button>
          </div>
        </>
      ) : (
        <>
          <p>
            {row.uses.length} direct references. Only keys without known or possible uses can be
            deleted.
          </p>
          {reason && <p role="alert">{reason}</p>}
          <label>
            New key
            <input value={target} onChange={(event) => setTarget(event.target.value)} />
          </label>
          <p>Enter the full key to rename it or move it to another namespace.</p>
          <div className="repeat-actions">
            <button onClick={back}>Back to results</button>
            <button disabled={!!reason || row.status !== 'unused'} onClick={() => submit(null)}>
              Review deletion
            </button>
            <button
              className="primary"
              disabled={!!reason || !target.trim() || target === name}
              onClick={() => submit(target)}
            >
              Review move
            </button>
          </div>
        </>
      )}
      {error && <p role="alert">{error}</p>}
      {saving && <p role="status">Checking project files…</p>}
    </fieldset>
  )
}
