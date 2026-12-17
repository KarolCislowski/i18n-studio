import { useEffect, useState } from 'react'
import { fileReview, previewDraft, type Entry } from '../../shared/catalog'
import { diff, markedLines } from './diff'
import './files.css'

export type Load = typeof fileReview
type Props = { token: string; load: Load }
function Contents({ token, load, index }: Props & { index: number }) {
  const [file, set] = useState<{ from?: string; to?: string }>()
  const [error, fail] = useState('')
  useEffect(() => {
    let current = true
    load({ token, index })
      .then((value) => {
        if (current) set(value as typeof file)
      })
      .catch((e) => {
        if (current) fail(e.message)
      })
    return () => {
      current = false
    }
  }, [load, token, index])
  if (error) return <p role="alert">{error}</p>
  if (!file) return <p>Loading file…</p>
  return (
    <pre className="file-diff" tabIndex={0}>
      {diff(file.from ?? '', file.to ?? '').map(({ kind, text }, i) => {
        const Tag = kind === 'add' ? 'ins' : kind === 'remove' ? 'del' : 'span'
        const prefix = kind === 'add' ? '+ ' : kind === 'remove' ? '- ' : '  '
        return (
          <Tag key={i}>
            {markedLines(text, prefix)}
            {!text.endsWith('\n') && ' ⟨no final newline⟩'}
          </Tag>
        )
      })}
    </pre>
  )
}

function Diagnostics({ token, load }: Props) {
  const [busy, set] = useState(false)
  const [result, show] = useState<{ total: number; issues: string[] }>()
  const [error, fail] = useState('')
  async function check() {
    set(true)
    fail('')
    show(undefined)
    try {
      show((await load({ token, action: 'check' })) as typeof result)
    } catch (e) {
      fail((e as Error).message)
    } finally {
      set(false)
    }
  }
  return (
    <>
      <button type="button" disabled={busy} onClick={check}>
        {busy ? 'Checking…' : 'Check TypeScript'}
      </button>
      {result && (
        <div role="status">
          Project diagnostics including existing issues · {result.total}
          {result.issues.length > 0 && <pre>{result.issues.join('\n')}</pre>}
        </div>
      )}
      {error && <p role="alert">{error}</p>}
    </>
  )
}

export function Files({ token, load, applied = false }: Props & { applied?: boolean }) {
  const [paths, set] = useState<string[]>()
  const [index, select] = useState(0)
  const [error, fail] = useState('')
  useEffect(() => {
    let current = true
    load({ token, action: 'paths' })
      .then((value) => {
        if (current) set(value as string[])
      })
      .catch((e) => {
        if (current) fail(e.message)
      })
    return () => {
      current = false
    }
  }, [load, token])
  if (error) return <p role="alert">{error}</p>
  if (!paths) return <p>Loading changes…</p>
  if (!paths.length) return <p>No file changes.</p>
  return (
    <section className="review-files">
      <label>
        Changed file
        <select
          aria-label="Changed file"
          value={index}
          onChange={(e) => select(Number(e.target.value))}
        >
          {paths.map((path, i) => (
            <option key={path} value={i}>
              {path}
            </option>
          ))}
        </select>
      </label>
      <Contents key={index} token={token} load={load} index={index} />
      {!applied && <Diagnostics token={token} load={load} />}
    </section>
  )
}

export function FileReview({
  token,
  load = fileReview,
}: {
  token: string
  load?: Load | undefined
}) {
  const [open, set] = useState(false)
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => set(!open)}>
        {open ? 'Hide files' : 'Review files'}
      </button>
      {open && <Files key={token} token={token} load={load} />}
    </>
  )
}

export function DraftFiles({
  locale,
  messageKey,
  entry,
  value,
}: {
  locale: string
  messageKey: string
  entry: Entry
  value: string
}) {
  const [token, set] = useState('')
  const [error, fail] = useState('')
  return token ? (
    <Files token={token} load={fileReview} />
  ) : (
    <>
      <button
        type="button"
        onClick={() =>
          previewDraft(locale, messageKey, entry, value)
            .then(set)
            .catch((e) => fail(e.message))
        }
      >
        Review catalog file
      </button>
      {error && <p role="alert">{error}</p>}
    </>
  )
}
