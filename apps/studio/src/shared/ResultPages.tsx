import { useState, type ReactNode } from 'react'

export function ResultPages<T>({
  rows,
  label,
  children,
}: {
  rows: T[]
  label: string
  children: (row: T) => ReactNode
}) {
  const [page, go] = useState(0)
  const size = 12
  const pages = Math.ceil(rows.length / size)
  const current = Math.max(0, Math.min(page, pages - 1))
  return (
    <>
      {rows.slice(current * size, (current + 1) * size).map(children)}
      {pages > 1 && (
        <div className="repeat-actions">
          <button type="button" disabled={!current} onClick={() => go(current - 1)}>
            Previous {label}
          </button>
          <span>
            {current + 1} / {pages}
          </span>
          <button type="button" disabled={current + 1 === pages} onClick={() => go(current + 1)}>
            Next {label}
          </button>
        </div>
      )}
    </>
  )
}
