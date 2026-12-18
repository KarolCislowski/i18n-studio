import type { Candidate } from '../../shared/candidate'
import { Plus, Undo2 } from 'lucide-react'

export function HardcodedText({
  texts,
  excluded,
  onRestore,
  error,
  onAdd,
}: {
  excluded: string[]
  onRestore: (id: string) => void
  error: string
  texts: Candidate[]
  onAdd: (text: Candidate) => void
}) {
  if (!texts.length) return null
  const hidden = (candidate: Candidate) => excluded.includes(candidate.location?.occurrence ?? '')
  const inferred = texts.filter((row) => row.rendered)
  const visible = texts.filter((row) => !row.rendered && !hidden(row))
  const ignored = texts.filter(hidden)
  return (
    <>
      {inferred.length > 0 && (
        <div className="static-copy" role="region" aria-label="Rendered text">
          <h2>
            Rendered text <span>{inferred.length}</span>
          </h2>
          <small>Source unverified. May include dynamic data.</small>
          {inferred.map((row) => (
            <button type="button" key={row.text} onClick={() => onAdd(row)}>
              <Plus />
              <span>{row.text}</span>
            </button>
          ))}
        </div>
      )}
      {(visible.length > 0 || ignored.length > 0) && (
        <div className="static-copy" role="region" aria-label="Hardcoded text">
          <h2>
            Hardcoded text <span>{visible.length}</span>
          </h2>
          {visible.map((text) => (
            <button
              type="button"
              key={JSON.stringify(text.location ?? text.text)}
              title="Create a translation key"
              onClick={() => onAdd(text)}
            >
              <Plus />
              <span>
                {text.text}
                {text.location && (
                  <small>
                    {text.location.path}:{text.location.line}
                  </small>
                )}
              </span>
            </button>
          ))}
          {ignored.length > 0 && (
            <details>
              <summary>Excluded ({ignored.length})</summary>
              {ignored.map(
                ({ text, location }) =>
                  location?.occurrence && (
                    <button
                      type="button"
                      key={location.occurrence}
                      aria-label={'Restore ' + text}
                      onClick={() => onRestore(location.occurrence!)}
                    >
                      <Undo2 />
                      <span>
                        {text}
                        <small>
                          {location.path}:{location.line}
                        </small>
                      </span>
                    </button>
                  ),
              )}
            </details>
          )}
          {error && <p role="alert">{error}</p>}
        </div>
      )}
    </>
  )
}
