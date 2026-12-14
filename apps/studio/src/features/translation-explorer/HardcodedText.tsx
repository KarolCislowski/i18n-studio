import type { Candidate } from '../../shared/candidate'
import { Plus } from 'lucide-react'

export function HardcodedText({
  texts,
  onAdd,
}: {
  texts: Candidate[]
  onAdd: (text: Candidate) => void
}) {
  if (!texts.length) return null
  return (
    <div className="static-copy" role="region" aria-label="Hardcoded text">
      <h2>
        Hardcoded text <span>{texts.length}</span>
      </h2>
      {texts.map((text) => (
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
    </div>
  )
}
