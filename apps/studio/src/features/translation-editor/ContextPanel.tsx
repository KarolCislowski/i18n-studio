import { useEffect, useState } from 'react'
import { BookOpen } from 'lucide-react'
import {
  onTableReview,
  requestMetadata,
  type Entry,
  type MetadataSession,
} from '../../shared/catalog'
import { guidance } from './guidance'
import { MetadataDialog } from './MetadataDialog'
import './context.css'

type Props = { messageKey: string; locale: string; entry: Entry; draft: string }
export function ContextPanel({ messageKey, locale, entry, draft }: Props) {
  const [session, setSession] = useState<MetadataSession>()
  const [error, setError] = useState('')
  const [open, setOpen] = useState(false)
  const [retry, setRetry] = useState(0)
  useEffect(() => onTableReview(() => setRetry((count) => count + 1)), [])
  useEffect(() => {
    let current = true
    requestMetadata(locale, messageKey, entry.revision)
      .then((result) => {
        if (current) {
          setSession(result)
          setError('')
        }
      })
      .catch((reason: unknown) => {
        if (current) setError(reason instanceof Error ? reason.message : 'Could not load metadata.')
      })
    return () => {
      current = false
    }
  }, [messageKey, locale, entry.revision, retry])
  if (error)
    return (
      <div className="context-panel">
        {error}
        <button onClick={() => setRetry(retry + 1)}>Retry metadata</button>
      </div>
    )
  if (!session) return null
  const { description, usage, limit, tone, review, terms } = session.value
  const { count, warnings } = guidance(draft, terms)
  const dirty = draft !== entry.value
  return (
    <div className="context-panel">
      <button className="context-open" onClick={() => setOpen(true)} aria-haspopup="dialog">
        <BookOpen />
        Context &amp; glossary
      </button>
      {description && <div>{description}</div>}
      {usage && (
        <div>
          <strong>Usage</strong> {usage}
        </div>
      )}
      {tone && (
        <div>
          <strong>Tone</strong> {tone}
        </div>
      )}
      <div className="context-info">
        {review !== 'Unreviewed' && <span>{dirty ? 'Unsaved draft' : review}</span>}
        {limit !== null && (
          <span className={count > limit ? 'over-limit' : ''}>
            {count} / {limit} characters
          </span>
        )}
      </div>
      {warnings.map((warning, index) => (
        <div className="term-warning" key={index}>
          {warning}
        </div>
      ))}
      {open && (
        <MetadataDialog
          session={session}
          onReload={setSession}
          savedText={entry.value}
          locale={locale}
          messageKey={messageKey}
          revision={entry.revision}
          dirty={dirty}
          onClose={() => setOpen(false)}
          onSaved={(next) => {
            setSession(next)
            setOpen(false)
          }}
        />
      )}
    </div>
  )
}
