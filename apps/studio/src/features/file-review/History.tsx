import { Confirmation } from '../../shared/Confirmation'
import { ToolDialog } from '../workspace-windows'
import { useEffect, useState } from 'react'
import { fileReview } from '../../shared/catalog'
import { Files, type Load } from './Files'

type Item = {
  token: string
  label: string
  time: string
  count: number
  revision?: string
  action?: 'undo' | 'redo' | 'restore'
  undone?: boolean
}
type Props = { load?: Load; changed: () => void }
const messages = {
  undo: 'Batch undone.',
  redo: 'Batch redone.',
  restore: 'Original files restored.',
  keep: 'Current files kept.',
}

export function FileHistory({
  load = fileReview,
  changed,
  open,
  active = false,
}: { active?: boolean; open?: () => void } & Props) {
  const [visible, show] = useState(false)
  const [interrupted, warn] = useState(false)

  useEffect(() => {
    let current = true
    load({ action: 'status' })
      .then((result) => {
        if (current) warn((result as { interrupted: boolean }).interrupted)
      })
      .catch(() => {})
    return () => {
      current = false
    }
  }, [load, visible, active])
  return (
    <>
      <button className="view" type="button" onClick={open ?? (() => show(true))}>
        {interrupted ? 'File history · Recovery needed' : 'File history'}
      </button>
      {visible && <HistoryDialog load={load} changed={changed} close={() => show(false)} />}
    </>
  )
}
export function HistoryDialog({
  load = fileReview,
  changed,
  close,
}: Props & { close: () => void }) {
  const [interrupted, warn] = useState(false)
  const [items, set] = useState<Item[]>([])
  const [token, select] = useState('')
  const [error, fail] = useState('')
  const [busy, wait] = useState(false)

  const [confirm, ask] = useState(false)
  const [message, notify] = useState('')
  const item = items.find((i) => i.token === token)
  async function refresh(selected = '') {
    const records = (await load({ action: 'history' })) as Item[]
    const recovery = records[0]?.action === 'restore'
    warn(recovery)
    set(records)
    select(recovery ? records[0]!.token : selected)
  }
  useEffect(() => {
    let active = true
    wait(true)
    void refresh()
      .catch((e: Error) => {
        if (active) fail(e.message)
      })
      .finally(() => {
        if (active) wait(false)
      })
    return () => {
      active = false
    }
  }, [load])
  async function apply(action: keyof typeof messages) {
    if (!item || busy) return
    fail('')
    notify('')
    wait(true)
    try {
      await load({ token, action, revision: item.revision, confirm })
      ask(false)
      notify(messages[action])
      changed()
      await refresh(action === 'redo' || action === 'undo' ? token : '')
    } catch (e) {
      ask(false)
      fail((e as Error).message)
    } finally {
      wait(false)
    }
  }
  return (
    <ToolDialog
      className="file-history"
      title="File history"
      closeLabel="Close"
      busy={busy}
      close={close}
    >
      {' '}
      {interrupted ? (
        <p>
          Studio stopped during a batch. Review the intended changes below. Restore returns affected
          files to their state before the interruption.
        </p>
      ) : (
        <p>Undo the most recent batch first. A new change clears the redo list.</p>
      )}
      {items.length ? (
        <select
          aria-label="Applied change"
          disabled={busy}
          value={token}
          onChange={(e) => {
            select(e.target.value)
            ask(false)
            fail('')
            notify('')
          }}
        >
          {!interrupted && <option value="">Select a change</option>}
          {items.map((i) => (
            <option key={i.token} value={i.token}>
              {i.undone ? 'Undone · ' : ''}
              {i.label} · {new Date(i.time).toLocaleString()} · {i.count}{' '}
              {i.count === 1 ? 'file' : 'files'}
            </option>
          ))}
        </select>
      ) : (
        !busy && !error && <p>No changes yet.</p>
      )}
      {item && <Files key={token} token={token} load={load} applied />}
      {item?.action === 'restore' ? (
        <div className="batch-actions">
          {confirm ? (
            <Confirmation title="Discard recovery copy" busy={busy} cancel={() => ask(false)}>
              <p>Discard the recovery copy? Any partial changes will stay on disk.</p>
              <button type="button" disabled={busy} onClick={() => ask(false)}>
                Cancel
              </button>
              <button type="button" disabled={busy} onClick={() => apply('keep')}>
                Discard recovery copy
              </button>
            </Confirmation>
          ) : (
            <>
              <button type="button" disabled={busy} onClick={() => apply('restore')}>
                Restore original files
              </button>
              <button type="button" disabled={busy} onClick={() => ask(true)}>
                Keep current files
              </button>
            </>
          )}
        </div>
      ) : (
        item?.action && (
          <div className="batch-actions">
            <button type="button" disabled={busy} onClick={() => apply(item.action!)}>
              {item.action === 'undo' ? 'Undo batch' : 'Redo batch'}
            </button>
          </div>
        )
      )}
      {busy && <p role="status">Working…</p>}
      {message && !busy && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </ToolDialog>
  )
}
