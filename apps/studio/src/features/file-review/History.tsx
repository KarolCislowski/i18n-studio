import { useState, useRef } from 'react'
import { createPortal } from 'react-dom'
import { fileReview } from '../../shared/catalog'
import { Files, type Load } from './Files'

type Item = { token: string; label: string; time: string; count: number }
export function FileHistory({ load = fileReview }: { load?: Load }) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [items, set] = useState<Item[]>()
  const [token, select] = useState('')
  const [error, fail] = useState('')
  function open() {
    set(undefined)
    select('')
    fail('')
    dialog.current?.showModal()
    load({ action: 'history' })
      .then((result) => set(result as Item[]))
      .catch((e) => fail(e.message))
  }
  return (
    <>
      <button className="view" type="button" onClick={open}>
        File history
      </button>
      {createPortal(
        <dialog
          className="file-history"
          aria-label="File history"
          ref={dialog}
          onClose={() => select('')}
        >
          <button type="button" onClick={() => dialog.current?.close()}>
            Close
          </button>
          <h2>File history</h2>
          <p>Recent changes applied in this server session</p>
          {error ? (
            <p role="alert">{error}</p>
          ) : !items ? (
            <p>Loading changes…</p>
          ) : !items.length ? (
            <p>No changes yet.</p>
          ) : (
            <select
              aria-label="Applied change"
              value={token}
              onChange={(e) => select(e.target.value)}
            >
              <option value="">Select a change</option>
              {items.map((item) => (
                <option key={item.token} value={item.token}>
                  {item.label} · {new Date(item.time).toLocaleString()} · {item.count}{' '}
                  {item.count === 1 ? 'file' : 'files'}
                </option>
              ))}
            </select>
          )}
          {token && <Files key={token} token={token} load={load} applied />}
        </dialog>,
        document.body,
      )}
    </>
  )
}
