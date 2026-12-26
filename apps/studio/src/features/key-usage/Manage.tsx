import { Confirmation } from '../../shared/Confirmation'
import type { KeyPreview } from '../../../server/keyUsage/changes'
import { locales } from '../../shared/languages'
import { Split } from './Split'
import { Merge } from './Merge'
import { useState } from 'react'
import { reviewKey, applyKey, type KeyOptions } from '../../shared/catalog'
import type { UsageReport } from '../../../server/keyUsage/report'
import { ChangePreview } from './ChangePreview'
type Props = {
  name: string
  report: UsageReport
  back: () => void
  saving: boolean
  setSaving: (value: boolean) => void
  done: (message: string, mergedInto?: string) => void
}
function successMessage({ splitting, merging, key, target, uses }: KeyPreview) {
  if (splitting)
    return (
      'Created ' +
      target +
      ' for ' +
      uses.length +
      (uses.length === 1 ? ' selected usage.' : ' selected usages.')
    )
  if (merging) return 'Merged ' + key + ' into ' + target + '.'
  if (target) return 'Moved ' + key + ' to ' + target + '.'
  return 'Deleted ' + key + '.'
}

export function Manage({ name, report, back, saving, setSaving, done }: Props) {
  const [mode, setMode] = useState<'manage' | 'merge' | 'split'>('manage')
  const [target, setTarget] = useState(name)
  const [preview, setPreview] = useState<KeyPreview>()
  const [error, setError] = useState('')
  const row = report.keys.find((row) => row.key === name)!
  const reason =
    row.missing.length === locales.length
      ? 'Add a translation before managing this key.'
      : report.skipped || report.ignoredDirectories
        ? 'Resolve skipped files and ignored directories before changing keys.'
        : report.dynamic.some((ref) => name.startsWith(ref.prefix))
          ? 'Resolve dynamic references before changing this key.'
          : ''
  async function submit(destination: string | null, options?: KeyOptions) {
    setSaving(true)
    setError('')
    try {
      if (!preview) setPreview(await reviewKey(name, destination, options))
      else {
        await applyKey(preview.token)
        done(successMessage(preview), preview.merging ? (preview.target ?? undefined) : undefined)
      }
    } catch (e) {
      setPreview(undefined)
      setError((e as Error).message)
    } finally {
      setSaving(false)
    }
  }
  const review = preview && (
    <ChangePreview
      preview={preview}
      back={() => setPreview(undefined)}
      apply={() => submit(preview.target)}
    />
  )
  return (
    <fieldset disabled={saving}>
      <h3>{name}</h3>
      {mode === 'split' && (
        <div hidden={!!preview}>
          <Split
            row={row}
            cancel={() => {
              setMode('manage')
              setError('')
            }}
            review={(target, split) => submit(target, { split })}
          />
        </div>
      )}
      {mode === 'merge' && (
        <div hidden={!!preview}>
          <Merge
            name={name}
            report={report}
            setSaving={setSaving}
            cancel={() => {
              setMode('manage')
              setError('')
            }}
            review={(target, merge) => submit(target, { merge })}
          />
        </div>
      )}
      {preview ? (
        preview.target ? (
          review
        ) : (
          <Confirmation title="Review deletion" busy={saving} cancel={() => setPreview(undefined)}>
            {review}
          </Confirmation>
        )
      ) : mode !== 'manage' ? null : (
        <>
          <p>
            {row.uses.length} direct references. Only keys without known or possible uses can be
            deleted.
          </p>
          {reason && <p role="alert">{reason}</p>}
          <div className="repeat-actions">
            <button
              disabled={!!reason || row.uses.length < 2}
              onClick={() => {
                setError('')
                setMode('split')
              }}
            >
              Split key
            </button>
            <button
              disabled={!!reason}
              onClick={() => {
                setError('')
                setMode('merge')
              }}
            >
              Merge into existing key
            </button>
          </div>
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
